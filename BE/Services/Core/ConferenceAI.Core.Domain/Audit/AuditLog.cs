using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Audit;

public class AuditLog : BaseEntity
{
    private AuditLog()
    {
    }

    public AuditLog(
        Guid? actorUserId,
        string? actorEmail,
        string action,
        string entityName,
        string? entityId = null,
        Guid? conferenceId = null,
        string? details = null)
    {
        if (string.IsNullOrWhiteSpace(action))
            throw new ArgumentException("Hành động không được để trống.");

        if (string.IsNullOrWhiteSpace(entityName))
            throw new ArgumentException("Tên thực thể không được để trống.");

        ActorUserId = actorUserId;
        ActorEmail = actorEmail?.Trim();
        Action = action.Trim();
        EntityName = entityName.Trim();
        EntityId = entityId?.Trim();
        ConferenceId = conferenceId;
        Details = details?.Trim();
        CreatedAt = DateTime.UtcNow;
    }

    public Guid? ActorUserId { get; private set; }

    public string? ActorEmail { get; private set; }

    public string Action { get; private set; } = string.Empty;

    public string EntityName { get; private set; } = string.Empty;

    public string? EntityId { get; private set; }

    public Guid? ConferenceId { get; private set; }

    public string? Details { get; private set; }

    public DateTime CreatedAt { get; private set; }
}
