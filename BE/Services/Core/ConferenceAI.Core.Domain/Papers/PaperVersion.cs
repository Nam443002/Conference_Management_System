using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Papers;

public class PaperVersion : AuditedEntity
{
    private PaperVersion()
    {
    }

    public PaperVersion(
        Guid paperId,
        int versionNumber,
        Guid documentId,
        string fileName,
        long fileSize,
        string? submissionNotes = null,
        Guid? submittedByUserId = null)
    {
        if (paperId == Guid.Empty)
            throw new ArgumentException("Id bài báo không hợp lệ.");

        if (versionNumber <= 0)
            throw new ArgumentException("Số phiên bản bài báo phải lớn hơn 0.");

        if (documentId == Guid.Empty)
            throw new ArgumentException("Tài liệu đính kèm không hợp lệ.");

        PaperId = paperId;
        VersionNumber = versionNumber;
        DocumentId = documentId;
        FileName = fileName.Trim();
        FileSize = fileSize;
        SubmissionNotes = submissionNotes?.Trim();
        CreatedBy = submittedByUserId;
        CreatedAt = DateTime.UtcNow;
    }

    public Guid PaperId { get; private set; }

    public Paper Paper { get; private set; } = null!;

    public int VersionNumber { get; private set; }

    public Guid DocumentId { get; private set; }

    public string FileName { get; private set; } = string.Empty;

    public long FileSize { get; private set; }

    public string? SubmissionNotes { get; private set; }
}

