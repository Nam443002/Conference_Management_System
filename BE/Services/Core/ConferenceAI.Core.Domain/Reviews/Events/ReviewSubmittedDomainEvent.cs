using ConferenceAI.Constants.Reviews;

namespace ConferenceAI.Core.Domain.Reviews;

/// <summary>
/// Sự kiện domain phát sinh khi Người phản biện gửi chính thức bản đánh giá (UC-08).
/// </summary>
public sealed record ReviewSubmittedDomainEvent(
    Guid ReviewId,
    Guid AssignmentId,
    Guid PaperId,
    Guid ReviewerId,
    double Score,
    DecisionType Recommendation,
    DateTime SubmittedAt);

