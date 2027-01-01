using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Documents;

public sealed class StoredDocument : BaseEntity
{
    private StoredDocument()
    {
    }

    public StoredDocument(
        string fileId,
        string originalFileName,
        string contentType,
        long fileSize,
        Guid ownerId,
        DateTime createdAtUtc)
    {
        if (string.IsNullOrWhiteSpace(fileId))
            throw new ArgumentException("FileId không được để trống.", nameof(fileId));

        if (string.IsNullOrWhiteSpace(originalFileName))
            throw new ArgumentException("Tên file không được để trống.", nameof(originalFileName));

        if (string.IsNullOrWhiteSpace(contentType))
            throw new ArgumentException("ContentType không được để trống.", nameof(contentType));

        if (fileSize <= 0)
            throw new ArgumentOutOfRangeException(nameof(fileSize), "Dung lượng file phải lớn hơn 0.");

        if (ownerId == Guid.Empty)
            throw new ArgumentException("OwnerId không hợp lệ.", nameof(ownerId));

        FileId = fileId.Trim();
        OriginalFileName = originalFileName.Trim();
        ContentType = contentType.Trim();
        FileSize = fileSize;
        OwnerId = ownerId;
        CreatedAtUtc = createdAtUtc;
    }

    public string FileId { get; private set; } = string.Empty;

    public string OriginalFileName { get; private set; } = string.Empty;

    public string ContentType { get; private set; } = string.Empty;

    public long FileSize { get; private set; }

    public Guid OwnerId { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
}
