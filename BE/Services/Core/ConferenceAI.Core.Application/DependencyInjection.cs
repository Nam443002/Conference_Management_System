using ConferenceAI.Core.Application.Audit.Services;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Application.Common.Services;
using ConferenceAI.Core.Application.Conferences.Services;
using ConferenceAI.Core.Application.Identity.Services;
using ConferenceAI.Core.Application.Papers.Services;
using ConferenceAI.Core.Application.Reports.Services;
using ConferenceAI.Core.Application.Reviews.Services;
using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.Core.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddCoreApplication(
        this IServiceCollection services)
    {
        services.AddScoped<IIdentityService, IdentityService>();
        services.AddScoped<IAuditLogService, AuditLogService>();
        services.AddScoped<IConferenceService, ConferenceService>();
        services.AddScoped<IPaperService, PaperService>();
        services.AddScoped<IReviewService, ReviewService>();
        services.AddScoped<IReportService, ReportService>();
        services.AddScoped<IDocumentAccessService, DocumentAccessService>();

        return services;
    }
}