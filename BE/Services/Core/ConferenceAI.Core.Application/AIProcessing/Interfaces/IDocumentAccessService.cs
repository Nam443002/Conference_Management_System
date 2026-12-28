namespace ConferenceAI.Core.Application.AIProcessing.Interfaces;

public sealed record StoredDocumentDto(
    string Id,
    string OriginalFileName,
    string ContentType,
    long Length,
    Guid OwnerId,
    DateTime CreatedAtUtc);

public interface IDocumentAccessService
{
    Task<IReadOnlyList<StoredDocumentDto>> ListAsync(
        Guid currentUserId,
        bool canAccessAll,
        int limit = 100,
        CancellationToken cancellationToken = default);

    Task<StoredDocumentDto?> GetAccessibleAsync(
        string fileId,
        Guid currentUserId,
        bool canAccessAll,
        CancellationToken cancellationToken = default);

    Task<Stream> OpenReadAccessibleAsync(
        string fileId,
        Guid currentUserId,
        bool canAccessAll,
        CancellationToken cancellationToken = default);

    Task DeleteAccessibleAsync(
        string fileId,
        Guid currentUserId,
        bool canReadAll,
        bool canDeleteAny,
        CancellationToken cancellationToken = default);
}
