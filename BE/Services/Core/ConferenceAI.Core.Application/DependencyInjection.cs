using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.Core.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddCoreApplication(
        this IServiceCollection services)
    {
        // Các Application Service sẽ được đăng ký tại đây.
        // Ví dụ:
        // services.AddScoped<IAuthenticationService,
        //     AuthenticationService>();

        return services;
    }
}