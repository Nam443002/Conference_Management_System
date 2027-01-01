using ConferenceAI.Constants.Conferences;
using ConferenceAI.Constants.Papers;
using ConferenceAI.Constants.Reviews;

namespace ConferenceAI.Core.Application.Papers.DTOs;

public sealed class PaperAuthorDto
{
    public Guid Id { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Organization { get; init; } = string.Empty;
    public string Country { get; init; } = string.Empty;
    public bool IsCorresponding { get; init; }
    public int DisplayOrder { get; init; }
}

public sealed class PaperVersionDto
{
    public Guid Id { get; init; }
    public int VersionNumber { get; init; }
    public Guid DocumentId { get; init; }
    public string FileName { get; init; } = string.Empty;
    public long FileSize { get; init; }
    public string? SubmissionNotes { get; init; }
    public DateTime CreatedAt { get; init; }
}

public sealed class PaperDecisionDto
{
    public Guid Id { get; init; }
    public DecisionType DecisionType { get; init; }
    public DateTime DecisionDate { get; init; }
    public string? CommentsToAuthor { get; init; }
    public string? InternalNotes { get; init; }
    public bool IsPublished { get; init; }
    public DateTime? PublishedAt { get; init; }
}

public sealed class PaperReviewSummaryDto
{
    public Guid AssignmentId { get; init; }
    public string ReviewerDisplayName { get; init; } = string.Empty;
    public ReviewAssignmentStatus Status { get; init; }
    public DateTime DueDate { get; init; }
    public double? Score { get; init; }
    public DecisionType? Recommendation { get; init; }
    public string? EvaluationSummary { get; init; }
    public string? Strengths { get; init; }
    public string? Weaknesses { get; init; }
    public string? DetailedComments { get; init; }
    public string? ConfidentialCommentsToChair { get; init; }
}

public sealed class PaperStatusHistoryDto
{
    public Guid Id { get; init; }
    public PaperStatus FromStatus { get; init; }
    public PaperStatus ToStatus { get; init; }
    public Guid ChangedByUserId { get; init; }
    public DateTime ChangedAt { get; init; }
    public string? Note { get; init; }
}

public sealed class PaperDto
{
    public Guid Id { get; init; }
    public Guid ConferenceId { get; init; }
    public Guid ConferenceCreatedBy { get; init; }
    public ConferenceStatus ConferenceStatus { get; init; }
    public bool CanManagePaper { get; init; }
    public string ConferenceAcronym { get; init; } = string.Empty;
    public string ConferenceTitle { get; init; } = string.Empty;
    public DateTime? SubmissionDeadline { get; init; }
    public DateTime? ReviewDeadline { get; init; }
    public DateTime? CameraReadyDeadline { get; init; }
    public string Code { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    public string Abstract { get; init; } = string.Empty;
    public string? Keywords { get; init; }
    public Guid? PrimaryTopicId { get; init; }
    public string? PrimaryTopicName { get; init; }
    public PaperStatus Status { get; init; }
    public Guid SubmittedByUserId { get; init; }
    public Guid? DocumentId { get; init; }
    public decimal? PlagiarismRate { get; init; }
    public string? PlagiarismStatus { get; init; }
    public string? AiSummary { get; init; }
    public double? AiConfidence { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime? UpdatedAt { get; init; }
    public IReadOnlyList<PaperAuthorDto> Authors { get; init; } = Array.Empty<PaperAuthorDto>();
    public IReadOnlyList<PaperVersionDto> Versions { get; init; } = Array.Empty<PaperVersionDto>();
    public IReadOnlyList<PaperReviewSummaryDto> Reviews { get; init; } = Array.Empty<PaperReviewSummaryDto>();
    public IReadOnlyList<PaperDecisionDto> Decisions { get; init; } = Array.Empty<PaperDecisionDto>();
    public IReadOnlyList<PaperStatusHistoryDto> StatusHistory { get; init; } = Array.Empty<PaperStatusHistoryDto>();
}

public sealed class CreatePaperAuthorDto
{
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Organization { get; init; } = string.Empty;
    public string Country { get; init; } = string.Empty;
    public bool IsCorresponding { get; init; }
}

public sealed class CreatePaperDto
{
    public Guid ConferenceId { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Abstract { get; init; } = string.Empty;
    public string? Keywords { get; init; }
    public Guid? PrimaryTopicId { get; init; }
    public Guid? DocumentId { get; init; }
    public string? FileName { get; init; }
    public long? FileSize { get; init; }
    public string? SubmissionNotes { get; init; }
    public bool SaveAsDraft { get; init; }
    public IReadOnlyList<CreatePaperAuthorDto>? Authors { get; init; }
}

public sealed class UpdatePaperDto
{
    public string Title { get; init; } = string.Empty;
    public string Abstract { get; init; } = string.Empty;
    public string? Keywords { get; init; }
    public Guid? PrimaryTopicId { get; init; }
}

public sealed class AddPaperVersionDto
{
    public Guid DocumentId { get; init; }
    public string FileName { get; init; } = string.Empty;
    public long FileSize { get; init; }
    public string? SubmissionNotes { get; init; }
}

public sealed class UpdatePaperAiDto
{
    public string? AiSummary { get; init; }
    public double? AiConfidence { get; init; }
    public decimal? PlagiarismRate { get; init; }
    public string? PlagiarismStatus { get; init; }
}

public sealed class MakeDecisionDto
{
    public DecisionType DecisionType { get; init; }
    public string? CommentsToAuthor { get; init; }
    public string? InternalNotes { get; init; }
    public string? ExceptionReason { get; init; }
}
