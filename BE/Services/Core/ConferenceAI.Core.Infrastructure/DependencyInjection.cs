
using System;
using System.IO;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Sockets;
using System.Security.Claims;
using System.Text;
using System.Text.RegularExpressions;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Infrastructure.AIProcessing;
using ConferenceAI.Core.Infrastructure.Authentication;
using ConferenceAI.Core.Infrastructure.Email;
using ConferenceAI.Core.Infrastructure.FileStorage;
using ConferenceAI.Core.Infrastructure.Ollama;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.Core.Infrastructure.PdfProcessing;
using ConferenceAI.InfrastructureBase.FileStorage;
using ConferenceAI.Utilities.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace ConferenceAI.Core.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddCoreInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment? environment = null)
    {
        AddPersistence(services, configuration);

        AddSharedServices(services, environment);

        AddDocumentAI(
            services,
            configuration,
            environment);

        AddJwtAuthentication(
            services,
            configuration,
            environment);

        return services;
    }

    private static void AddPersistence(
        IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString =
            configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException(
                "Không tìm thấy ConnectionStrings:DefaultConnection.");

        services.AddDbContext<ConferenceDbContext>(options =>
        {
            options.UseNpgsql(connectionString);
        });

        services.AddScoped<IConferenceDbContext>(
            provider => provider.GetRequiredService<ConferenceDbContext>());
    }

    private static void AddSharedServices(
        IServiceCollection services,
        IHostEnvironment? environment)
    {
        services.AddHttpContextAccessor();

        services.AddScoped<IPasswordHasherService, PasswordHasherService>();
        services.AddScoped<ITokenService, JwtTokenService>();
        services.AddScoped<ICurrentUserService, CurrentUserService>();

        if (environment?.IsEnvironment("Test") == true)
        {
            services.AddScoped<IEmailSender, DevelopmentEmailSender>();
        }
        else
        {
            services.AddScoped<IEmailSender, EmailSender>();
        }
    }

    private static void AddDocumentAI(
        IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment? hostEnvironment)
    {
        var storageSection = configuration.GetSection(
            FileStorageOptions.SectionName);

        services.Configure<FileStorageOptions>(storageSection);

        var storageOptions = storageSection.Get<FileStorageOptions>()
            ?? new FileStorageOptions();

        var contentRoot = hostEnvironment?.ContentRootPath
            ?? Directory.GetCurrentDirectory();

        var storageRoot = Path.IsPathRooted(storageOptions.RootPath)
            ? storageOptions.RootPath
            : Path.Combine(contentRoot, storageOptions.RootPath);

        services.AddSingleton(
            new LocalFileStorageService(
                storageRoot,
                storageOptions.MaxPdfBytes));

        services.AddSingleton<IFileStorageService, DatabaseFileStorageService>();

        var ocrSection = configuration.GetSection(PdfOcrOptions.SectionName);
        services
            .AddOptions<PdfOcrOptions>()
            .Bind(ocrSection)
            .Validate(
                options => options.Dpi is >= 72 and <= 400,
                "PdfOcr:Dpi phải nằm trong khoảng 72 đến 400.")
            .Validate(
                options => options.MaxPages > 0,
                "PdfOcr:MaxPages phải lớn hơn 0.")
            .Validate(
                options => options.TimeoutSeconds > 0,
                "PdfOcr:TimeoutSeconds phải lớn hơn 0.")
            .Validate(
                options => !string.IsNullOrWhiteSpace(options.Languages) &&
                           Regex.IsMatch(options.Languages, "^[a-zA-Z0-9_+]+$"),
                "PdfOcr:Languages không hợp lệ.")
            .ValidateOnStart();

        services.AddSingleton<IPdfOcrService, TesseractPdfOcrService>();

        services.AddSingleton<IPdfTextExtractor>(provider =>
            new PdfPigTextExtractor(
                PdfPigTextExtractor.DefaultMaxPages,
                provider.GetRequiredService<IPdfOcrService>(),
                provider.GetRequiredService<IOptions<PdfOcrOptions>>(),
                provider.GetRequiredService<ILogger<PdfPigTextExtractor>>()));

        var ollamaSection = configuration.GetSection(
            OllamaOptions.SectionName);

        var ollamaOptions = ollamaSection.Get<OllamaOptions>()
            ?? new OllamaOptions();

        var ollamaUri = ValidateOllamaUri(
            ollamaOptions.BaseUrl,
            ollamaOptions.AllowRemote);

        services
            .AddOptions<OllamaOptions>()
            .Bind(ollamaSection)
            .Validate(
                options => options.TimeoutSeconds > 0,
                "Ollama:TimeoutSeconds phải lớn hơn 0.")
            .Validate(
                options => options.NumCtx >= 2048,
                "Ollama:NumCtx phải từ 2048 trở lên.")
            .Validate(
                options => options.MaxChunkCharacters >= 2000,
                "Ollama:MaxChunkCharacters phải từ 2000 trở lên.")
            .Validate(
                options => options.ChunkOverlapCharacters >= 0 &&
                           options.ChunkOverlapCharacters < options.MaxChunkCharacters / 2,
                "Ollama:ChunkOverlapCharacters phải >= 0 và nhỏ hơn một nửa MaxChunkCharacters.")
            .Validate(
                options => options.MaxChunks > 0,
                "Ollama:MaxChunks phải lớn hơn 0.")
            .Validate(
                options => string.IsNullOrEmpty(options.ApiKey) ||
                           (!options.ApiKey.Contains('\r') && !options.ApiKey.Contains('\n')),
                "Ollama:ApiKey không hợp lệ.")
            .ValidateOnStart();

        services
            .AddHttpClient<IDocumentAIAnalyzer, OllamaDocumentAnalyzer>(
                client => ConfigureOllamaHttpClient(
                    client,
                    ollamaUri,
                    ollamaOptions))
            .ConfigurePrimaryHttpMessageHandler(() =>
                new SocketsHttpHandler
                {
                    AllowAutoRedirect = false,
                    UseProxy = ollamaOptions.AllowRemote
                });

        services.AddSingleton(provider =>
            new AIProcessingJobService(
                provider.GetRequiredService<IFileStorageService>(),
                provider.GetRequiredService<IPdfTextExtractor>(),
                provider.GetRequiredService<IDocumentAIAnalyzer>(),
                provider.GetRequiredService<ILogger<AIProcessingJobService>>(),
                provider.GetRequiredService<IServiceScopeFactory>()));

        services.AddSingleton<IAIProcessingJobService>(
            provider => provider.GetRequiredService<AIProcessingJobService>());

        services.AddHostedService(
            provider => provider.GetRequiredService<AIProcessingJobService>());
    }

    public static void ConfigureOllamaHttpClient(
        HttpClient client,
        Uri baseAddress,
        OllamaOptions options)
    {
        client.BaseAddress = baseAddress;
        client.Timeout = TimeSpan.FromSeconds(
            options.TimeoutSeconds);

        if (options.AllowRemote)
        {
            client.DefaultRequestHeaders.TryAddWithoutValidation(
                "ngrok-skip-browser-warning",
                "true");
        }

        if (!string.IsNullOrWhiteSpace(options.ApiKey))
        {
            client.DefaultRequestHeaders.Authorization =
                new AuthenticationHeaderValue(
                    "Bearer",
                    options.ApiKey.Trim());
        }
    }

    public static Uri ValidateOllamaUri(
        string baseUrl,
        bool allowRemote)
    {
        if (!Uri.TryCreate(
                baseUrl,
                UriKind.Absolute,
                out var uri) ||
            !string.IsNullOrEmpty(uri.UserInfo) ||
            !string.IsNullOrEmpty(uri.Query) ||
            !string.IsNullOrEmpty(uri.Fragment))
        {
            throw new InvalidOperationException(
                "Ollama:BaseUrl không hợp lệ hoặc chứa userinfo, query hoặc fragment.");
        }

        if (!allowRemote)
        {
            var isAllowedLocalHost = uri.IsLoopback ||
                string.Equals(uri.Host, "host.docker.internal", StringComparison.OrdinalIgnoreCase);

            if (uri.Scheme != Uri.UriSchemeHttp || !isAllowedLocalHost)
            {
                throw new InvalidOperationException(
                    "Ollama:BaseUrl phải là HTTP loopback local (hoặc host.docker.internal) khi AllowRemote = false, ví dụ http://127.0.0.1:11434.");
            }
        }
        else
        {
            if (uri.Scheme != Uri.UriSchemeHttps)
            {
                throw new InvalidOperationException(
                    "Ollama:BaseUrl bắt buộc dùng HTTPS khi AllowRemote = true.");
            }

            if (uri.IsLoopback || IsBlockedRemoteIp(uri.Host))
            {
                throw new InvalidOperationException(
                    "Ollama:BaseUrl không được trỏ tới loopback hoặc địa chỉ link-local khi AllowRemote = true.");
            }
        }

        return uri.AbsoluteUri.EndsWith('/')
            ? uri
            : new Uri(uri.AbsoluteUri + "/");
    }

    private static bool IsBlockedRemoteIp(string host)
    {
        if (!IPAddress.TryParse(host, out var ip))
        {
            return false;
        }

        var isIpv4LinkLocal = ip.AddressFamily == AddressFamily.InterNetwork &&
            ip.GetAddressBytes() is [169, 254, ..];

        return IPAddress.IsLoopback(ip) ||
            ip.IsIPv6LinkLocal ||
            isIpv4LinkLocal;
    }

    private static bool IsAllowedLocalOllamaHost(Uri uri) =>
        uri.IsLoopback ||
        string.Equals(
            uri.Host,
            "host.docker.internal",
            StringComparison.OrdinalIgnoreCase);

    private static void AddJwtAuthentication(
        IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment? environment)
    {
        var secret = ResolveJwtSecret(configuration, environment);

        var issuer = configuration["Jwt:Issuer"] ?? string.Empty;
        var audience = configuration["Jwt:Audience"] ?? string.Empty;

        services.Configure<JwtOptions>(
            configuration.GetSection(JwtOptions.SectionName));

        services.PostConfigure<JwtOptions>(options =>
        {
            if (string.IsNullOrWhiteSpace(options.SecretKey))
            {
                options.SecretKey = secret;
            }

            if (string.IsNullOrWhiteSpace(options.Issuer))
            {
                options.Issuer = issuer;
            }

            if (string.IsNullOrWhiteSpace(options.Audience))
            {
                options.Audience = audience;
            }
        });

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters =
                    new TokenValidationParameters
                    {
                        ValidateIssuer = true,
                        ValidateAudience = true,
                        ValidateLifetime = true,
                        ValidateIssuerSigningKey = true,
                        ValidIssuer = issuer,
                        ValidAudience = audience,
                        IssuerSigningKey = new SymmetricSecurityKey(
                            Encoding.UTF8.GetBytes(secret)),
                        ClockSkew = TimeSpan.Zero,
                        RoleClaimType = ClaimTypes.Role,
                        NameClaimType = ClaimTypes.NameIdentifier
                    };
            });

        services.AddAuthorization(options =>
        {
            options.AddPolicy(
                RoleNames.Administrator,
                policy => policy.RequireRole(RoleNames.Administrator));

            options.AddPolicy(
                RoleNames.Organizer,
                policy => policy.RequireRole(RoleNames.Organizer));

            options.AddPolicy(
                RoleNames.Author,
                policy => policy.RequireRole(RoleNames.Author));

            options.AddPolicy(
                RoleNames.Reviewer,
                policy => policy.RequireRole(RoleNames.Reviewer));

            options.AddPolicy(
                PermissionKeys.UsersManage,
                policy => policy.RequireRole(RoleNames.Administrator));

            options.AddPolicy(
                PermissionKeys.ConferencesManage,
                policy => policy.RequireRole(
                    RoleNames.Administrator,
                    RoleNames.Organizer));

            options.AddPolicy(
                PermissionKeys.PapersSubmit,
                policy => policy.RequireRole(RoleNames.Author));

            options.AddPolicy(
                PermissionKeys.ReviewsSubmit,
                policy => policy.RequireRole(RoleNames.Reviewer));

            options.AddPolicy(
                PermissionKeys.DecisionsManage,
                policy => policy.RequireRole(
                    RoleNames.Administrator,
                    RoleNames.Organizer));
        });
    }

    private static string ResolveJwtSecret(
        IConfiguration configuration,
        IHostEnvironment? environment)
    {
        var secret = configuration["Jwt:Secret"];

        if (string.IsNullOrWhiteSpace(secret))
        {
            secret = configuration["Jwt:SecretKey"];
        }

        if (string.IsNullOrWhiteSpace(secret))
        {
            secret = Environment.GetEnvironmentVariable("JWT_SECRET");
        }

        if (!string.IsNullOrWhiteSpace(secret))
        {
            if (secret.Length < 32)
            {
                throw new InvalidOperationException(
                    "JWT Secret phải có ít nhất 32 ký tự.");
            }

            return secret;
        }

        if (environment?.IsEnvironment("Test") == true)
        {
            return "TestOnly-In-Memory-Secret-Key-At-Least-32-Chars!";
        }

        throw new InvalidOperationException(
            "Cấu hình JWT Secret chưa được thiết lập. " +
            "Hãy đặt 'Jwt:Secret' trong appsettings hoặc biến môi trường 'JWT_SECRET'.");
    }
}