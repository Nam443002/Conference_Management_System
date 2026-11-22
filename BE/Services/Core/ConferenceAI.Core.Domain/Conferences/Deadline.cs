using ConferenceAI.Constants.Conferences;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Conferences;

public class Deadline : AuditedEntity
{
    private Deadline()
    {
    }

    public Deadline(
        Guid conferenceId,
        DeadlineType type,
        string name,
        DateTime dueDate,
        string? description = null,
        Guid? createdByUserId = null)
    {
        if (conferenceId == Guid.Empty)
            throw new ArgumentException("Id hội thảo không hợp lệ.");

        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Tên mốc thời hạn không được để trống.");

        ConferenceId = conferenceId;
        Type = type;
        Name = name.Trim();
        DueDate = ToUtc(dueDate);
        Description = description?.Trim();
        CreatedBy = createdByUserId;
        CreatedAt = DateTime.UtcNow;
    }

    public Guid ConferenceId { get; private set; }

    public Conference Conference { get; private set; } = null!;

    public DeadlineType Type { get; private set; }

    public string Name { get; private set; } = string.Empty;

    public DateTime DueDate { get; private set; }

    public string? Description { get; private set; }

    public void Update(
        string name,
        DateTime dueDate,
        DeadlineType? type = null,
        string? description = null,
        Guid? updatedByUserId = null)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Tên mốc thời hạn không được để trống.");

        Name = name.Trim();
        DueDate = ToUtc(dueDate);
        if (type.HasValue)
        {
            Type = type.Value;
        }
        Description = description?.Trim();
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    private static DateTime ToUtc(DateTime dt)
    {
        return dt.Kind switch
        {
            DateTimeKind.Utc => dt,
            DateTimeKind.Local => dt.ToUniversalTime(),
            _ => DateTime.SpecifyKind(dt, DateTimeKind.Utc)
        };
    }
}

