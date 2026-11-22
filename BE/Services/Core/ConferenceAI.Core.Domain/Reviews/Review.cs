using ConferenceAI.Constants.Reviews;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Reviews;

public class Review : AuditedEntity
{
    private Review()
    {
    }

    public Review(
        Guid assignmentId,
        double score,
        string evaluationSummary,
        DecisionType recommendation,
        string? strengths = null,
        string? weaknesses = null,
        string? detailedComments = null,
        string? confidentialCommentsToChair = null,
        Guid? reviewerUserId = null)
    {
        if (assignmentId == Guid.Empty)
            throw new ArgumentException("Id phân công phản biện không hợp lệ.");

        if (string.IsNullOrWhiteSpace(evaluationSummary))
            throw new ArgumentException("Tóm tắt đánh giá phản biện không được để trống.");

        AssignmentId = assignmentId;
        Score = score;
        EvaluationSummary = evaluationSummary.Trim();
        Recommendation = recommendation;
        Strengths = strengths?.Trim();
        Weaknesses = weaknesses?.Trim();
        DetailedComments = detailedComments?.Trim();
        ConfidentialCommentsToChair = confidentialCommentsToChair?.Trim();
        CreatedBy = reviewerUserId;
        CreatedAt = DateTime.UtcNow;
    }

    public Guid AssignmentId { get; private set; }

    public ReviewAssignment Assignment { get; private set; } = null!;

    public double Score { get; private set; }

    public string EvaluationSummary { get; private set; } = string.Empty;

    public string? Strengths { get; private set; }

    public string? Weaknesses { get; private set; }

    public string? DetailedComments { get; private set; }

    public string? ConfidentialCommentsToChair { get; private set; }

    public DecisionType Recommendation { get; private set; }

    public ICollection<ReviewCriteriaScore> CriteriaScores { get; private set; }
        = new List<ReviewCriteriaScore>();

    public void Update(
        double score,
        string evaluationSummary,
        DecisionType recommendation,
        string? strengths = null,
        string? weaknesses = null,
        string? detailedComments = null,
        string? confidentialCommentsToChair = null,
        Guid? updatedByUserId = null)
    {
        if (string.IsNullOrWhiteSpace(evaluationSummary))
            throw new ArgumentException("Tóm tắt đánh giá phản biện không được để trống.");

        Score = score;
        EvaluationSummary = evaluationSummary.Trim();
        Recommendation = recommendation;
        Strengths = strengths?.Trim();
        Weaknesses = weaknesses?.Trim();
        DetailedComments = detailedComments?.Trim();
        ConfidentialCommentsToChair = confidentialCommentsToChair?.Trim();
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }
}

