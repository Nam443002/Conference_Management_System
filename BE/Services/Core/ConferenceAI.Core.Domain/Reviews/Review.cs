using ConferenceAI.Constants.Reviews;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Reviews;

public class Review : AuditedEntity
{
    private readonly List<ReviewSubmittedDomainEvent> _domainEvents = new();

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
        Guid? reviewerUserId = null,
        ReviewStatus status = ReviewStatus.Draft)
    {
        if (assignmentId == Guid.Empty)
            throw new ArgumentException("Id phân công phản biện không hợp lệ.");

        if (status == ReviewStatus.Submitted && string.IsNullOrWhiteSpace(evaluationSummary))
            throw new ArgumentException("Tóm tắt đánh giá phản biện không được để trống.");

        if (status == ReviewStatus.Draft && string.IsNullOrWhiteSpace(evaluationSummary))
            throw new ArgumentException("Tóm tắt đánh giá phản biện không được để trống.");

        AssignmentId = assignmentId;
        Score = score;
        EvaluationSummary = evaluationSummary.Trim();
        Recommendation = recommendation;
        Strengths = strengths?.Trim();
        Weaknesses = weaknesses?.Trim();
        DetailedComments = detailedComments?.Trim();
        ConfidentialCommentsToChair = confidentialCommentsToChair?.Trim();
        Status = status;
        SubmittedAt = status == ReviewStatus.Submitted ? DateTime.UtcNow : null;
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

    public ReviewStatus Status { get; private set; } = ReviewStatus.Draft;

    public DateTime? SubmittedAt { get; private set; }

    public ICollection<ReviewCriteriaScore> CriteriaScores { get; private set; }
        = new List<ReviewCriteriaScore>();

    public IReadOnlyCollection<ReviewSubmittedDomainEvent> DomainEvents => _domainEvents.AsReadOnly();

    public static Review CreateDraft(
        Guid assignmentId,
        double score,
        string? evaluationSummary,
        DecisionType recommendation,
        string? strengths = null,
        string? weaknesses = null,
        string? detailedComments = null,
        string? confidentialCommentsToChair = null,
        Guid? reviewerUserId = null)
    {
        if (assignmentId == Guid.Empty)
            throw new ArgumentException("Id phân công phản biện không hợp lệ.");

        return new Review
        {
            AssignmentId = assignmentId,
            Score = score,
            EvaluationSummary = evaluationSummary?.Trim() ?? string.Empty,
            Recommendation = recommendation,
            Strengths = strengths?.Trim(),
            Weaknesses = weaknesses?.Trim(),
            DetailedComments = detailedComments?.Trim(),
            ConfidentialCommentsToChair = confidentialCommentsToChair?.Trim(),
            Status = ReviewStatus.Draft,
            CreatedBy = reviewerUserId,
            CreatedAt = DateTime.UtcNow
        };
    }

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
        if (Status == ReviewStatus.Submitted)
            throw new InvalidOperationException("Phản biện đã được gửi chính thức, không thể chỉnh sửa.");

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

    public void SaveDraft(
        double score,
        string evaluationSummary,
        DecisionType recommendation,
        string? strengths = null,
        string? weaknesses = null,
        string? detailedComments = null,
        string? confidentialCommentsToChair = null,
        Guid? updatedByUserId = null)
    {
        if (Status == ReviewStatus.Submitted)
            throw new InvalidOperationException("Phản biện đã được gửi chính thức, không thể lưu nháp đè lên.");

        Score = score;
        EvaluationSummary = evaluationSummary?.Trim() ?? string.Empty;
        Recommendation = recommendation;
        Strengths = strengths?.Trim();
        Weaknesses = weaknesses?.Trim();
        DetailedComments = detailedComments?.Trim();
        ConfidentialCommentsToChair = confidentialCommentsToChair?.Trim();
        Status = ReviewStatus.Draft;
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    public void Submit(Guid paperId, Guid reviewerId)
    {
        if (Status == ReviewStatus.Submitted)
            throw new InvalidOperationException("Phản biện đã được gửi chính thức trước đó.");

        if (string.IsNullOrWhiteSpace(EvaluationSummary))
            throw new ArgumentException("Tóm tắt đánh giá phản biện không được để trống khi gửi chính thức.");

        Status = ReviewStatus.Submitted;
        SubmittedAt = DateTime.UtcNow;
        UpdatedAt = SubmittedAt;
        UpdatedBy = reviewerId;

        _domainEvents.Add(new ReviewSubmittedDomainEvent(
            Id,
            AssignmentId,
            paperId,
            reviewerId,
            Score,
            Recommendation,
            SubmittedAt.Value));
    }

    public void ClearDomainEvents() => _domainEvents.Clear();
}
