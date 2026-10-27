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
using System.Text;

namespace ConferenceAI.Core.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddCoreInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment hostEnvironment)
    {
        AddPersistence(
            services,
            configuration);

        AddSharedServices(services);

        AddDocumentAI(
            services,
            configuration,
            hostEnvironment);

        AddJwtAuthentication(
            services,
            configuration);

        return services;
    }

    private static void AddDocumentAI(
        IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment hostEnvironment)
    {
        var storageOptions = configuration
            .GetSection(FileStorageOptions.SectionName)
            .Get<FileStorageOptions>()
            ?? new FileStorageOptions();

        var storageRoot = Path.IsPathRooted(storageOptions.RootPath)
            ? storageOptions.RootPath
            : Path.Combine(
                hostEnvironment.ContentRootPath,
                storageOptions.RootPath);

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
                options => options.MaxChunkCharacters >= 2000,
                "Ollama:MaxChunkCharacters phải từ 2000 trở lên.")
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

    private static Uri ValidateLocalOllamaUri(
        string baseUrl)
    {
        if (!Uri.TryCreate(
                baseUrl,
                UriKind.Absolute,
                out var uri) ||
            uri.Scheme != Uri.UriSchemeHttp ||
            !uri.IsLoopback ||
            !string.IsNullOrEmpty(uri.UserInfo) ||
            !string.IsNullOrEmpty(uri.Query) ||
            !string.IsNullOrEmpty(uri.Fragment))
        {
            throw new InvalidOperationException(
                "Ollama:BaseUrl phải là HTTP loopback local, ví dụ http://127.0.0.1:11434.");
        }

        return uri;
    }

    private static void AddPersistence(
        IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString =
            configuration.GetConnectionString(
                "DefaultConnection")
            ?? throw new InvalidOperationException(
                "Không tìm thấy ConnectionStrings:DefaultConnection.");

        services.AddDbContext<ConferenceDbContext>(
            options =>
            {
                options.UseNpgsql(connectionString);
            });
    }

    private static void AddSharedServices(
        IServiceCollection services)
    {
        services.AddScoped<
            IPasswordHasherService,
            PasswordHasherService>();

        services.AddScoped<
            IEmailSender,
            DevelopmentEmailSender>();

        services.AddHttpContextAccessor();

        services.AddScoped<
            ICurrentUserService,
            CurrentUserService>();

        services.AddScoped<
            ITokenService,
            JwtTokenService>();
    }

    private static void AddJwtAuthentication(
        IServiceCollection services,
        IConfiguration configuration)
    {
        var jwtSection =
            configuration.GetSection(
                JwtOptions.SectionName);

        var jwtOptions =
            jwtSection.Get<JwtOptions>()
            ?? throw new InvalidOperationException(
                "Không tìm thấy cấu hình Jwt.");

        ValidateJwtOptions(jwtOptions);

        services
            .AddOptions<JwtOptions>()
            .Bind(jwtSection)
            .ValidateOnStart();

        services
            .AddAuthentication(
                JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters =
                    new TokenValidationParameters
                    {
                        ValidateIssuer = true,
                        ValidIssuer =
                            jwtOptions.Issuer,

                        ValidateAudience = true,
                        ValidAudience =
                            jwtOptions.Audience,

                        ValidateLifetime = true,

                        ValidateIssuerSigningKey = true,
                        IssuerSigningKey =
                            new SymmetricSecurityKey(
                                Encoding.UTF8.GetBytes(
                                    jwtOptions.SecretKey)),

                        NameClaimType =
                            System.Security.Claims
                                .ClaimTypes.Name,

                        RoleClaimType =
                            System.Security.Claims
                                .ClaimTypes.Role,

                        ClockSkew = TimeSpan.Zero
                    };
            });

        services.AddAuthorization();
    }

    private static void ValidateJwtOptions(
        JwtOptions options)
    {
        if (string.IsNullOrWhiteSpace(
                options.Issuer))
        {
            throw new InvalidOperationException(
                "Jwt:Issuer không được để trống.");
        }

        if (string.IsNullOrWhiteSpace(
                options.Audience))
        {
            throw new InvalidOperationException(
                "Jwt:Audience không được để trống.");
        }

        if (string.IsNullOrWhiteSpace(
                options.SecretKey) ||
            options.SecretKey.Length < 32)
        {
            throw new InvalidOperationException(
                "Jwt:SecretKey phải có ít nhất 32 ký tự.");
        }

        if (options.ExpirationMinutes <= 0)
        {
            throw new InvalidOperationException(
                "Jwt:ExpirationMinutes phải lớn hơn 0.");
        }
    }
}
