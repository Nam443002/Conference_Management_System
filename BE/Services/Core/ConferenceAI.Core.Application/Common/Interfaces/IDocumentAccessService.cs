namespace ConferenceAI.Core.Application.Common.Interfaces;

public interface IDocumentAccessService
{
    Task<bool> CanReadDocumentAsync(
        string documentId,
        Guid fileOwnerId,
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<bool> CanDeleteDocumentAsync(
        Guid fileOwnerId,
        Guid userId,
        CancellationToken cancellationToken = default);
}
