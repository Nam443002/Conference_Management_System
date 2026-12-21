namespace ConferenceAI.InfrastructureBase.FileStorage;

public interface IFileStorageService
{
    Task<StoredFileDto> SavePdfAsync(
        UploadedFileDto file,
        Guid ownerId,
        CancellationToken cancellationToken = default);

    Task<StoredFileDto?> GetAsync(
        string fileId,
        Guid ownerId,
        CancellationToken cancellationToken = default);

    Task<StoredFileDto?> GetByIdAsync(
        string fileId,
        CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    Task<Stream> OpenReadAsync(
        string fileId,
        Guid ownerId,
        CancellationToken cancellationToken = default);

    Task DeleteAsync(
        string fileId,
        Guid ownerId,
        CancellationToken cancellationToken = default);
}
