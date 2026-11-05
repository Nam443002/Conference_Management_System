namespace ConferenceAI.Core.Application.AIProcessing.Models;

public enum AIProcessingJobStatus
{
    Queued,
    Processing,
    Completed,
    Failed
}

public sealed record AIProcessingJobDto(
    Guid Id,
    string DocumentId,
    Guid OwnerId,
    AIProcessingJobStatus Status,
    int Progress,
    string Message,
    DocumentAnalysisResult? Result,
    string? ErrorCode,
    DateTime CreatedAtUtc,
    DateTime UpdatedAtUtc);
