using ConferenceAI.Core.Application.Reviews.DTOs;

namespace ConferenceAI.Core.Application.Reviews.Services;

public interface IReviewService
{
    Task<IReadOnlyList<ReviewerCandidateDto>> GetReviewerCandidatesAsync(
        Guid? paperId = null,
        CancellationToken ct = default);

    Task<IReadOnlyList<ReviewAssignmentDto>> GetAssignmentsAsync(
        Guid? paperId = null,
        bool mineOnly = false,
        CancellationToken ct = default);

    Task<ReviewAssignmentDto> AssignReviewerAsync(AssignReviewerDto dto, CancellationToken ct = default);

    Task CancelAssignmentAsync(Guid assignmentId, CancellationToken ct = default);

    Task<ReviewAssignmentDto> AcceptAssignmentAsync(Guid assignmentId, CancellationToken ct = default);

    Task<ReviewAssignmentDto> DeclineAssignmentAsync(Guid assignmentId, DeclineAssignmentDto dto, CancellationToken ct = default);

    Task<ReviewAssignmentDto> SaveDraftReviewAsync(Guid assignmentId, SubmitReviewDto dto, CancellationToken ct = default);

    Task<ReviewAssignmentDto> SubmitReviewAsync(Guid assignmentId, SubmitReviewDto dto, CancellationToken ct = default);
}
