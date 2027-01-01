using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Documents;

public sealed class AIProcessingJob : BaseEntity
{
    public const int MaxMessageLength = 500;
    public const string StatusQueued = "Queued";
    public const string StatusProcessing = "Processing";
    public const string StatusCompleted = "Completed";
    public const string StatusFailed = "Failed";

    private AIProcessingJob()
    {
    }

    public AIProcessingJob(
        string documentId,
        Guid ownerId)
    {
        if (string.IsNullOrWhiteSpace(documentId))
            throw new ArgumentException("DocumentId không được để trống.", nameof(documentId));

        if (ownerId == Guid.Empty)
            throw new ArgumentException("OwnerId không hợp lệ.", nameof(ownerId));

        var now = DateTime.UtcNow;
        DocumentId = documentId.Trim();
        OwnerId = ownerId;
        Status = StatusQueued;
        Progress = 0;
        Message = "Đang chờ xử lý";
        CreatedAtUtc = now;
        UpdatedAtUtc = now;
    }

    public string DocumentId { get; private set; } = string.Empty;

    public Guid OwnerId { get; private set; }

    public string Status { get; private set; } = StatusQueued;

    public int Progress { get; private set; }

    public string Message { get; private set; } = string.Empty;

    public string? ResultJson { get; private set; }

    public string? ErrorCode { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }

    public DateTime UpdatedAtUtc { get; private set; }

    public void MarkProcessing(int progress, string message)
    {
        Status = StatusProcessing;
        Progress = Math.Clamp(progress, 0, 100);
        Message = Limit(message, MaxMessageLength);
        ErrorCode = null;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void MarkCompleted(string resultJson, string message = "Hoàn tất")
    {
        Status = StatusCompleted;
        Progress = 100;
        ResultJson = resultJson;
        ErrorCode = null;
        Message = Limit(message, MaxMessageLength);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void MarkFailed(string errorCode, string message)
    {
        Status = StatusFailed;
        Progress = 100;
        ResultJson = null;
        ErrorCode = Limit(errorCode, 100);
        Message = Limit(message, MaxMessageLength);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void ResetToQueued(string message)
    {
        Status = StatusQueued;
        Progress = 0;
        ResultJson = null;
        ErrorCode = null;
        Message = Limit(message, MaxMessageLength);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    private static string Limit(string value, int maxLength) =>
        value.Length <= maxLength ? value : value[..maxLength];
}
