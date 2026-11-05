namespace ConferenceAI.InfrastructureBase.FileStorage;

public sealed record UploadedFileDto(
    string OriginalFileName,
    string ContentType,
    long Length,
    Stream Content);

public sealed record StoredFileDto(
    string Id,
    string OriginalFileName,
    string ContentType,
    long Length,
    Guid OwnerId,
    DateTime CreatedAtUtc);
