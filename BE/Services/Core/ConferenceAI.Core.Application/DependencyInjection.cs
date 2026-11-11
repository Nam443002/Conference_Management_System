using ConferenceAI.Core.Application.Audit.Services;
using ConferenceAI.Core.Application.Conferences.Services;
using ConferenceAI.Core.Application.Identity.Services;
using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.Core.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddCoreApplication(
        this IServiceCollection services)
    {
        services.AddScoped<IIdentityService, IdentityService>();
        services.AddScoped<IConferenceService, ConferenceService>();
        services.AddScoped<IAuditLogService, AuditLogService>();

        return services;
    }
}
