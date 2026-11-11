using ConferenceAI.Core.Application.Audit.DTOs;

namespace ConferenceAI.Core.Application.Audit.Services;

public interface IAuditLogService
{
    Task LogAsync(
        string action,
        string entityName,
        string? entityId = null,
        Guid? conferenceId = null,
        string? details = null,
        CancellationToken ct = default);

    Task<IReadOnlyList<AuditLogDto>> GetLogsAsync(
        string? entityName = null,
        string? action = null,
        CancellationToken ct = default);

    Task<IReadOnlyList<AuditLogDto>> GetLogsByConferenceAsync(
        Guid conferenceId,
        CancellationToken ct = default);
}
