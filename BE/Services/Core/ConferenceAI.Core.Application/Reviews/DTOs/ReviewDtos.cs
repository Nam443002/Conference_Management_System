using ConferenceAI.Constants.Reviews;

namespace ConferenceAI.Core.Application.Reviews.DTOs;

public sealed class ReviewerCandidateDto
{
    public Guid UserId { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Organization { get; init; } = string.Empty;
    public string? AcademicTitle { get; init; }
    public string? ResearchFields { get; init; }
    public int ActiveAssignmentsCount { get; init; }
    public int CompletedReviewsCount { get; init; }
    public double? AverageScoreGiven { get; init; }
    public bool HasConflictOfInterest { get; init; }
    public string? ConflictReason { get; init; }
}

public sealed class CriteriaScoreInputDto
{
    public Guid ReviewCriterionId { get; init; }
    public double Score { get; init; }
    public string? Comments { get; init; }
}

public sealed class CriteriaScoreDto
{
    public Guid ReviewCriterionId { get; init; }
    public string CriterionName { get; init; } = string.Empty;
    public double Weight { get; init; }
    public double MaxScore { get; init; }
    public double Score { get; init; }
    public string? Comments { get; init; }
}

public sealed class ReviewDetailDto
{
    public Guid Id { get; init; }
    public double Score { get; init; }
    public string EvaluationSummary { get; init; } = string.Empty;
    public string? Strengths { get; init; }
    public string? Weaknesses { get; init; }
    public string? DetailedComments { get; init; }
    public string? ConfidentialCommentsToChair { get; init; }
    public DecisionType Recommendation { get; init; }
    public ReviewStatus Status { get; init; }
    public DateTime? SubmittedAt { get; init; }
    public DateTime CreatedAt { get; init; }
    public IReadOnlyList<CriteriaScoreDto> CriteriaScores { get; init; } = Array.Empty<CriteriaScoreDto>();
}

public sealed class ReviewAssignmentDto
{
    public Guid Id { get; init; }
    public Guid PaperId { get; init; }
    public string PaperCode { get; init; } = string.Empty;
    public string PaperTitle { get; init; } = string.Empty;
    public string PaperAbstract { get; init; } = string.Empty;
    public string ConferenceAcronym { get; init; } = string.Empty;
    public Guid ReviewerId { get; init; }
    public string ReviewerName { get; init; } = string.Empty;
    public string ReviewerEmail { get; init; } = string.Empty;
    public ReviewAssignmentStatus Status { get; init; }
    public DateTime AssignedDate { get; init; }
    public DateTime DueDate { get; init; }
    public string? InvitationNote { get; init; }
    public DateTime? ResponseDate { get; init; }
    public string? ResponseReason { get; init; }
    public ReviewDetailDto? Review { get; init; }
}

public sealed class AssignReviewerDto
{
    public Guid PaperId { get; init; }
    public Guid ReviewerId { get; init; }
    public DateTime DueDate { get; init; }
    public string? InvitationNote { get; init; }
    public bool ConfirmOrganizationConflict { get; init; }
}

public sealed class DeclineAssignmentDto
{
    public string? Reason { get; init; }
}

public sealed class SubmitReviewDto
{
    public double Score { get; init; }
    public string EvaluationSummary { get; init; } = string.Empty;
    public DecisionType Recommendation { get; init; }
    public string? Strengths { get; init; }
    public string? Weaknesses { get; init; }
    public string? DetailedComments { get; init; }
    public string? ConfidentialCommentsToChair { get; init; }
    public IReadOnlyList<CriteriaScoreInputDto>? CriteriaScores { get; init; }
}
