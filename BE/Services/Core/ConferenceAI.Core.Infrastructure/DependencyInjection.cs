using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Infrastructure.Authentication;
using ConferenceAI.Core.Infrastructure.Email;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.Utilities.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using System.Text;

namespace ConferenceAI.Core.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddCoreInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        AddPersistence(
            services,
            configuration);

        AddSharedServices(services);

        AddJwtAuthentication(
            services,
            configuration);

        return services;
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