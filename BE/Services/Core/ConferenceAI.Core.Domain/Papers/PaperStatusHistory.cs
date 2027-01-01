using ConferenceAI.Constants.Papers;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Papers;

/// <summary>
/// Lưu lịch sử thay đổi trạng thái của bài báo (UC-04).
/// </summary>
public class PaperStatusHistory : BaseEntity
{
    private PaperStatusHistory()
    {
    }

    public PaperStatusHistory(
        Guid paperId,
        PaperStatus fromStatus,
        PaperStatus toStatus,
        Guid changedByUserId,
        string? note = null)
    {
        if (paperId == Guid.Empty)
            throw new ArgumentException("Id bài báo không hợp lệ.");

        if (changedByUserId == Guid.Empty)
            throw new ArgumentException("Người thay đổi trạng thái không hợp lệ.");

        PaperId = paperId;
        FromStatus = fromStatus;
        ToStatus = toStatus;
        ChangedByUserId = changedByUserId;
        ChangedAt = DateTime.UtcNow;
        Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
    }

    public Guid PaperId { get; private set; }

    public Paper Paper { get; private set; } = null!;

    public PaperStatus FromStatus { get; private set; }

    public PaperStatus ToStatus { get; private set; }

    public Guid ChangedByUserId { get; private set; }

    public DateTime ChangedAt { get; private set; }

    public string? Note { get; private set; }
}

