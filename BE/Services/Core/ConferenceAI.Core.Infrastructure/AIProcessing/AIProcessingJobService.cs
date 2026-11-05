using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using System.Collections.Concurrent;
using System.Threading.Channels;

namespace ConferenceAI.Core.Infrastructure.AIProcessing;

public sealed class AIProcessingJobService :
    BackgroundService,
    IAIProcessingJobService
{
    private readonly ConcurrentDictionary<Guid, AIProcessingJobDto> _jobs = new();
    private readonly Channel<QueuedJob> _queue = Channel.CreateBounded<QueuedJob>(
        new BoundedChannelOptions(100)
        {
            FullMode = BoundedChannelFullMode.Wait,
            SingleReader = true,
            SingleWriter = false
        });
    private readonly IFileStorageService _fileStorage;
    private readonly IPdfTextExtractor _pdfTextExtractor;
    private readonly IDocumentAIAnalyzer _documentAIAnalyzer;
    private readonly ILogger<AIProcessingJobService> _logger;

    public AIProcessingJobService(
        IFileStorageService fileStorage,
        IPdfTextExtractor pdfTextExtractor,
        IDocumentAIAnalyzer documentAIAnalyzer,
        ILogger<AIProcessingJobService> logger)
    {
        _fileStorage = fileStorage;
        _pdfTextExtractor = pdfTextExtractor;
        _documentAIAnalyzer = documentAIAnalyzer;
        _logger = logger;
    }

    public async Task<AIProcessingJobDto> EnqueueAsync(
        string documentId,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        if (await _fileStorage.GetAsync(
                documentId,
                ownerId,
                cancellationToken) is null)
        {
            throw new KeyNotFoundException(
                "Không tìm thấy tài liệu PDF.");
        }

        var now = DateTime.UtcNow;
        var job = new AIProcessingJobDto(
            Guid.NewGuid(),
            documentId,
            ownerId,
            AIProcessingJobStatus.Queued,
            0,
            "Đang chờ xử lý",
            null,
            null,
            now,
            now);

        if (!_jobs.TryAdd(job.Id, job) ||
            !_queue.Writer.TryWrite(new QueuedJob(
                job.Id,
                documentId,
                ownerId)))
        {
            _jobs.TryRemove(job.Id, out _);
            throw new UserFriendlyException(
                "Hàng đợi AI đang đầy. Vui lòng thử lại sau.",
                "AI_QUEUE_FULL",
                503);
        }

        _logger.LogInformation(
            "Queued AI job {JobId} for document {DocumentId} and owner {OwnerId}.",
            job.Id,
            documentId,
            ownerId);

        return job;
    }

    public AIProcessingJobDto? Get(
        Guid jobId,
        Guid ownerId) =>
        _jobs.TryGetValue(jobId, out var job) &&
        job.OwnerId == ownerId
            ? job
            : null;

    protected override async Task ExecuteAsync(
        CancellationToken stoppingToken)
    {
        await foreach (var queued in _queue.Reader.ReadAllAsync(stoppingToken))
        {
            await ProcessAsync(
                queued,
                stoppingToken);
        }
    }

    private async Task ProcessAsync(
        QueuedJob queued,
        CancellationToken cancellationToken)
    {
        Update(
            queued.JobId,
            AIProcessingJobStatus.Processing,
            10,
            "Đang đọc PDF");

        try
        {
            await using var stream = await _fileStorage.OpenReadAsync(
                queued.DocumentId,
                queued.OwnerId,
                cancellationToken);
            var extraction = await _pdfTextExtractor.ExtractAsync(
                stream,
                cancellationToken);

            Update(
                queued.JobId,
                AIProcessingJobStatus.Processing,
                55,
                $"Đã đọc {extraction.PageCount} trang; đang phân tích bằng Ollama local");

            var result = await _documentAIAnalyzer.AnalyzeAsync(
                extraction.FullText,
                cancellationToken);

            Update(
                queued.JobId,
                AIProcessingJobStatus.Completed,
                100,
                "Hoàn tất",
                result);

            _logger.LogInformation(
                "Completed AI job {JobId} for document {DocumentId}.",
                queued.JobId,
                queued.DocumentId);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception exception)
        {
            var errorCode = exception is UserFriendlyException userError
                ? userError.ErrorCode
                : "AI_PROCESSING_FAILED";
            Update(
                queued.JobId,
                AIProcessingJobStatus.Failed,
                100,
                "Xử lý thất bại",
                errorCode: errorCode);

            _logger.LogError(
                exception,
                "AI job {JobId} failed for document {DocumentId} with code {ErrorCode}.",
                queued.JobId,
                queued.DocumentId,
                errorCode);
        }
    }

    private void Update(
        Guid jobId,
        AIProcessingJobStatus status,
        int progress,
        string message,
        DocumentAnalysisResult? result = null,
        string? errorCode = null)
    {
        _jobs.AddOrUpdate(
            jobId,
            _ => throw new InvalidOperationException(
                $"Không tìm thấy AI job {jobId}."),
            (_, current) => current with
            {
                Status = status,
                Progress = progress,
                Message = message,
                Result = result,
                ErrorCode = errorCode,
                UpdatedAtUtc = DateTime.UtcNow
            });
    }

    private sealed record QueuedJob(
        Guid JobId,
        string DocumentId,
        Guid OwnerId);
}
