using ConferenceAI.Constants.Conferences;
using ConferenceAI.Core.Application.Conferences.DTOs;

namespace ConferenceAI.Core.Application.Conferences.Services;

public interface IConferenceService
{
    // ── Conference CRUD ──
    Task<IReadOnlyList<ConferenceDto>> GetConferencesAsync(
        ConferenceStatus? status = null,
        string? search = null,
        CancellationToken ct = default);

    Task<ConferenceDto> GetConferenceByIdAsync(
        Guid id,
        CancellationToken ct = default);

    Task<ConferenceDto> CreateConferenceAsync(
        CreateConferenceDto dto,
        CancellationToken ct = default);

    Task<ConferenceDto> UpdateConferenceAsync(
        Guid id,
        UpdateConferenceDto dto,
        CancellationToken ct = default);

    Task DeleteConferenceAsync(
        Guid id,
        CancellationToken ct = default);

    Task<ConferenceDto> ChangeStatusAsync(
        Guid id,
        ConferenceStatus newStatus,
        CancellationToken ct = default);

    Task<ConferenceDto> UpdateReviewCriteriaAsync(
        Guid id,
        UpdateReviewCriteriaRequestDto dto,
        CancellationToken ct = default);

    Task<ConferenceDto> ReopenSubmissionAsync(
        Guid id,
        CancellationToken ct = default);

    // ── Topics ──
    Task<IReadOnlyList<TopicDto>> GetTopicsAsync(
        Guid conferenceId,
        CancellationToken ct = default);

    Task<TopicDto> CreateTopicAsync(
        Guid conferenceId,
        CreateTopicDto dto,
        CancellationToken ct = default);

    Task<TopicDto> UpdateTopicAsync(
        Guid conferenceId,
        Guid topicId,
        UpdateTopicDto dto,
        CancellationToken ct = default);

    Task DeleteTopicAsync(
        Guid conferenceId,
        Guid topicId,
        CancellationToken ct = default);

    Task<TopicDto> ChangeTopicStatusAsync(
        Guid conferenceId,
        Guid topicId,
        TopicStatus newStatus,
        CancellationToken ct = default);

    Task<TopicDto> ActivateTopicAsync(
        Guid conferenceId,
        Guid topicId,
        CancellationToken ct = default);

    Task<TopicDto> DeactivateTopicAsync(
        Guid conferenceId,
        Guid topicId,
        CancellationToken ct = default);

    // ── Deadlines ──
    Task<IReadOnlyList<DeadlineDto>> GetDeadlinesAsync(
        Guid conferenceId,
        CancellationToken ct = default);

    Task<DeadlineDto> CreateDeadlineAsync(
        Guid conferenceId,
        CreateDeadlineDto dto,
        CancellationToken ct = default);

    Task<DeadlineDto> UpdateDeadlineAsync(
        Guid conferenceId,
        Guid deadlineId,
        UpdateDeadlineDto dto,
        CancellationToken ct = default);

    Task DeleteDeadlineAsync(
        Guid conferenceId,
        Guid deadlineId,
        CancellationToken ct = default);

    // ── Dashboard Overview ──
    Task<DashboardSummaryDto> GetDashboardSummaryAsync(
        CancellationToken ct = default);
}

