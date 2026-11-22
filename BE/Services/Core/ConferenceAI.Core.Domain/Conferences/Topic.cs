using ConferenceAI.Constants.Conferences;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Conferences;

public class Topic : AuditedEntity
{
    private Topic()
    {
    }

    public Topic(
        Guid conferenceId,
        string name,
        string? description = null,
        TopicStatus status = TopicStatus.Active,
        Guid? createdByUserId = null)
    {
        if (conferenceId == Guid.Empty)
            throw new ArgumentException("Id hội thảo không hợp lệ.");

        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Tên chủ đề không được để trống.");

        ConferenceId = conferenceId;
        Name = name.Trim();
        Description = description?.Trim();
        Status = status;
        CreatedBy = createdByUserId;
        CreatedAt = DateTime.UtcNow;
    }

    public Guid ConferenceId { get; private set; }

    public Conference Conference { get; private set; } = null!;

    public string Name { get; private set; } = string.Empty;

    public string? Description { get; private set; }

    public TopicStatus Status { get; private set; }

    public void Activate(Guid? updatedByUserId = null)
    {
        Status = TopicStatus.Active;
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    public void Deactivate(Guid? updatedByUserId = null)
    {
        Status = TopicStatus.Inactive;
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    public void Update(string name, string? description = null, TopicStatus? status = null, Guid? updatedByUserId = null)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Tên chủ đề không được để trống.");

        Name = name.Trim();
        Description = description?.Trim();
        if (status.HasValue)
        {
            Status = status.Value;
        }
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }
}

