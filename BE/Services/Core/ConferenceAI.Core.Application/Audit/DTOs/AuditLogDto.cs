namespace ConferenceAI.Core.Application.Audit.DTOs;

public class AuditLogDto
{
    public Guid Id { get; init; }
    public Guid? ActorUserId { get; init; }
    public string? ActorEmail { get; init; }
    public string Action { get; init; } = string.Empty;
    public string EntityName { get; init; } = string.Empty;
    public string? EntityId { get; init; }
    public Guid? ConferenceId { get; init; }
    public string? Details { get; init; }
    public DateTime CreatedAt { get; init; }
}
