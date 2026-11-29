
using System;
using System.IO;
using System.Security.Claims;
using System.Text;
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

        services.AddSingleton<IFileStorageService>(
            new LocalFileStorageService(
                storageRoot,
                storageOptions.MaxPdfBytes));

        services.AddSingleton<IPdfTextExtractor, PdfPigTextExtractor>();

        var ollamaSection = configuration.GetSection(
            OllamaOptions.SectionName);

        var ollamaOptions = ollamaSection.Get<OllamaOptions>()
            ?? new OllamaOptions();

        var ollamaUri = ValidateLocalOllamaUri(
            ollamaOptions.BaseUrl);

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
            .ValidateOnStart();

        services
            .AddHttpClient<IDocumentAIAnalyzer, OllamaDocumentAnalyzer>(
                client =>
                {
                    client.BaseAddress = ollamaUri;
                    client.Timeout = TimeSpan.FromSeconds(
                        ollamaOptions.TimeoutSeconds);
                })
            .ConfigurePrimaryHttpMessageHandler(() =>
                new SocketsHttpHandler
                {
                    AllowAutoRedirect = false,
                    UseProxy = false
                });

        services.AddSingleton<AIProcessingJobService>();

        services.AddSingleton<IAIProcessingJobService>(
            provider => provider.GetRequiredService<AIProcessingJobService>());

        services.AddHostedService(
            provider => provider.GetRequiredService<AIProcessingJobService>());
    }

    private static Uri ValidateLocalOllamaUri(string baseUrl)
    {
        if (!Uri.TryCreate(
                baseUrl,
                UriKind.Absolute,
                out var uri) ||
            uri.Scheme != Uri.UriSchemeHttp ||
            !IsAllowedLocalOllamaHost(uri) ||
            !string.IsNullOrEmpty(uri.UserInfo) ||
            !string.IsNullOrEmpty(uri.Query) ||
            !string.IsNullOrEmpty(uri.Fragment))
        {
            throw new InvalidOperationException(
                "Ollama:BaseUrl phải là HTTP local loopback hoặc host.docker.internal, ví dụ http://127.0.0.1:11434.");
        }

        return uri;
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
