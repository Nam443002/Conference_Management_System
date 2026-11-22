using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Conferences;

public class ReviewCriterion : AuditedEntity
{
    private ReviewCriterion()
    {
    }

    public ReviewCriterion(
        Guid conferenceId,
        string name,
        string? description = null,
        double weight = 1.0,
        double maxScore = 10.0,
        Guid? createdByUserId = null)
    {
        if (conferenceId == Guid.Empty)
            throw new ArgumentException("Id hội thảo không hợp lệ.");

        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Tên tiêu chí phản biện không được để trống.");

        if (maxScore <= 0)
            throw new ArgumentException("Điểm tối đa phải lớn hơn 0.");

        ConferenceId = conferenceId;
        Name = name.Trim();
        Description = description?.Trim();
        Weight = weight;
        MaxScore = maxScore;
        CreatedBy = createdByUserId;
        CreatedAt = DateTime.UtcNow;
    }

    public Guid ConferenceId { get; private set; }

    public Conference Conference { get; private set; } = null!;

    public string Name { get; private set; } = string.Empty;

    public string? Description { get; private set; }

    public double Weight { get; private set; }

    public double MaxScore { get; private set; }

    public void Update(string name, string? description = null, double? weight = null, double? maxScore = null, Guid? updatedByUserId = null)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Tên tiêu chí phản biện không được để trống.");

        Name = name.Trim();
        Description = description?.Trim();
        if (weight.HasValue)
            Weight = weight.Value;
        if (maxScore.HasValue)
        {
            if (maxScore.Value <= 0)
                throw new ArgumentException("Điểm tối đa phải lớn hơn 0.");
            MaxScore = maxScore.Value;
        }

        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }
}

