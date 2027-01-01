using ConferenceAI.Core.Application.AIProcessing.Models;

namespace ConferenceAI.Core.Application.AIProcessing.Interfaces;

public interface IAIProcessingJobService
{
    Task<AIProcessingJobDto> EnqueueAsync(
        string documentId,
        Guid ownerId,
        CancellationToken cancellationToken = default);

    AIProcessingJobDto? Get(
        Guid jobId,
        Guid ownerId);

    Task<AIProcessingJobDto?> GetAsync(
        Guid jobId,
        Guid ownerId,
        CancellationToken cancellationToken = default);

    Task<AIProcessingJobDto?> GetLatestByDocumentAsync(
        string documentId,
        Guid ownerId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyDictionary<string, AIProcessingJobDto>> GetLatestByDocumentsAsync(
        IReadOnlyCollection<string> documentIds,
        Guid ownerId,
        CancellationToken cancellationToken = default);
}
