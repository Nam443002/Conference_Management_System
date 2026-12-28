using ConferenceAI.Core.Application.AIProcessing.Models;

namespace ConferenceAI.Core.Application.AIProcessing.Interfaces;

public interface IAIProcessingJobService
{
    Task<AIProcessingJobDto> EnqueueAsync(
        string documentId,
        Guid ownerId,
        bool canAccessAll = false,
        CancellationToken cancellationToken = default);

    Task<AIProcessingJobDto?> GetAsync(
        Guid jobId,
        Guid ownerId,
        bool canAccessAll = false,
        CancellationToken cancellationToken = default);

    Task<AIProcessingJobDto?> GetLatestByDocumentAsync(
        string documentId,
        Guid ownerId,
        bool canAccessAll = false,
        CancellationToken cancellationToken = default);
}
