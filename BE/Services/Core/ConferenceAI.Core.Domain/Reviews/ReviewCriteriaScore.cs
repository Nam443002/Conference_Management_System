using ConferenceAI.Core.Domain.Conferences;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Reviews;

public class ReviewCriteriaScore : BaseEntity
{
    private ReviewCriteriaScore()
    {
    }

    public ReviewCriteriaScore(
        Guid reviewId,
        Guid reviewCriterionId,
        double score,
        string? comments = null)
    {
        if (reviewId == Guid.Empty)
            throw new ArgumentException("Id đánh giá phản biện không hợp lệ.");

        if (reviewCriterionId == Guid.Empty)
            throw new ArgumentException("Id tiêu chí không hợp lệ.");

        ReviewId = reviewId;
        ReviewCriterionId = reviewCriterionId;
        Score = score;
        Comments = comments?.Trim();
    }

    public Guid ReviewId { get; private set; }

    public Review Review { get; private set; } = null!;

    public Guid ReviewCriterionId { get; private set; }

    public ReviewCriterion ReviewCriterion { get; private set; } = null!;

    public double Score { get; private set; }

    public string? Comments { get; private set; }

    public void UpdateScore(double score, string? comments = null)
    {
        Score = score;
        Comments = comments?.Trim();
    }
}

