using System.Security.Claims;
using System.Text;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Infrastructure.Authentication;
using ConferenceAI.Core.Infrastructure.Email;
using ConferenceAI.Core.Infrastructure.Persistence;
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
        // ── Database ────────────────────────────────────────────────
        var connectionString =
            configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException(
                "Không tìm thấy ConnectionStrings:DefaultConnection.");

        services.AddDbContext<ConferenceDbContext>(options =>
        {
            options.UseNpgsql(connectionString);
        });

        // Đăng ký IConferenceDbContext như alias scoped của ConferenceDbContext
        // để Application layer không phụ thuộc trực tiếp vào EF implementation.
        services.AddScoped<IConferenceDbContext>(
            provider => provider.GetRequiredService<ConferenceDbContext>());

        // ── HTTP Context ────────────────────────────────────────────
        services.AddHttpContextAccessor();

        // ── Application Services ────────────────────────────────────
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

        // ── JWT Authentication ──────────────────────────────────────
        var secret = ResolveJwtSecret(configuration, environment);

        var issuer = configuration["Jwt:Issuer"] ?? string.Empty;
        var audience = configuration["Jwt:Audience"] ?? string.Empty;

        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.PostConfigure<JwtOptions>(opt =>
        {
            if (string.IsNullOrWhiteSpace(opt.SecretKey))
            {
                opt.SecretKey = secret;
            }
            if (string.IsNullOrWhiteSpace(opt.Issuer))
            {
                opt.Issuer = issuer;
            }
            if (string.IsNullOrWhiteSpace(opt.Audience))
            {
                opt.Audience = audience;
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

        // ── Authorization Policies ──────────────────────────────────
        services.AddAuthorization(options =>
        {
            // Role-based policies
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

            // Permission-based policies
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

        return services;
    }

    /// <summary>
    /// Giải quyết JWT secret theo thứ tự ưu tiên:
    /// 1. configuration["Jwt:Secret"] (appsettings / env override)
    /// 2. Environment variable JWT_SECRET
    /// 3. Key tạm trong bộ nhớ nếu môi trường Test (tránh gãy integration test)
    /// 4. InvalidOperationException nếu môi trường thật mà vẫn thiếu secret
    /// </summary>
    private static string ResolveJwtSecret(
        IConfiguration configuration,
        IHostEnvironment? environment)
    {
        var secret = configuration["Jwt:Secret"];

        if (!string.IsNullOrWhiteSpace(secret))
        {
            return secret;
        }

        secret = Environment.GetEnvironmentVariable("JWT_SECRET");

        if (!string.IsNullOrWhiteSpace(secret))
        {
            return secret;
        }

        // Môi trường Test: dùng key trong bộ nhớ để không làm gãy integration test.
        if (environment?.IsEnvironment("Test") == true)
        {
            return "TestOnly-In-Memory-Secret-Key-At-Least-32-Chars!";
        }

        throw new InvalidOperationException(
            "Cấu hình JWT Secret chưa được thiết lập. " +
            "Hãy đặt 'Jwt:Secret' trong appsettings hoặc biến môi trường 'JWT_SECRET'.");
    }
}