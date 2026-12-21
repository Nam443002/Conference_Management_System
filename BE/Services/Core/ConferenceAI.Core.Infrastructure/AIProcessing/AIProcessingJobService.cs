using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using System.Collections.Concurrent;
using System.Threading.Channels;

namespace ConferenceAI.Core.Infrastructure.AIProcessing;

public sealed class AIProcessingJobService :
    BackgroundService,
    IAIProcessingJobService
{
    private static readonly TimeSpan CompletedJobTtl = TimeSpan.FromMinutes(60);
    private const int MaxStoredJobs = 500;

    private readonly ConcurrentDictionary<Guid, AIProcessingJobDto> _jobs = new();
    private readonly ConcurrentDictionary<string, Guid> _activeDocumentJobs = new();
    private readonly object _enqueueGate = new();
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
    private readonly IServiceScopeFactory? _scopeFactory;

    public AIProcessingJobService(
        IFileStorageService fileStorage,
        IPdfTextExtractor pdfTextExtractor,
        IDocumentAIAnalyzer documentAIAnalyzer,
        ILogger<AIProcessingJobService> logger,
        IServiceScopeFactory? scopeFactory = null)
    {
        _fileStorage = fileStorage;
        _pdfTextExtractor = pdfTextExtractor;
        _documentAIAnalyzer = documentAIAnalyzer;
        _logger = logger;
        _scopeFactory = scopeFactory;
    }

    public async Task<AIProcessingJobDto> EnqueueAsync(
        string documentId,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        Guid fileOwnerId;

        if (_scopeFactory is null)
        {
            var stored = await _fileStorage.GetAsync(
                    documentId,
                    ownerId,
                    cancellationToken)
                ?? throw new KeyNotFoundException(
                    "Không tìm thấy tài liệu PDF.");

            fileOwnerId = stored.OwnerId;
        }
        else
        {
            var stored = await _fileStorage.GetByIdAsync(
                    documentId,
                    cancellationToken)
                ?? throw new KeyNotFoundException(
                    "Không tìm thấy tài liệu PDF.");

            using var scope = _scopeFactory.CreateScope();
            var documentAccess = scope.ServiceProvider
                .GetRequiredService<IDocumentAccessService>();

            if (!await documentAccess.CanReadDocumentAsync(
                    documentId,
                    stored.OwnerId,
                    ownerId,
                    cancellationToken))
            {
                throw new UserFriendlyException(
                    "Bạn không có quyền phân tích tài liệu PDF này.",
                    "FORBIDDEN",
                    403);
            }

            fileOwnerId = stored.OwnerId;
        }

        var activeKey = BuildActiveKey(ownerId, documentId);
        AIProcessingJobDto job;

        lock (_enqueueGate)
        {
            CleanupExpiredJobs();

            if (_activeDocumentJobs.TryGetValue(activeKey, out var existingJobId) &&
                _jobs.TryGetValue(existingJobId, out var existingJob) &&
                existingJob.Status is AIProcessingJobStatus.Queued or AIProcessingJobStatus.Processing)
            {
                _logger.LogInformation(
                    "Reusing active AI job {JobId} for document {DocumentId} and owner {OwnerId}.",
                    existingJob.Id,
                    documentId,
                    ownerId);

                return existingJob;
            }

            var now = DateTime.UtcNow;
            job = new AIProcessingJobDto(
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

            _jobs[job.Id] = job;
            _activeDocumentJobs[activeKey] = job.Id;

            if (!_queue.Writer.TryWrite(new QueuedJob(
                    job.Id,
                    documentId,
                    ownerId,
                    fileOwnerId,
                    activeKey)))
            {
                _jobs.TryRemove(job.Id, out _);
                _activeDocumentJobs.TryRemove(
                    new KeyValuePair<string, Guid>(activeKey, job.Id));

                throw new UserFriendlyException(
                    "Hàng đợi AI đang đầy. Vui lòng thử lại sau.",
                    "AI_QUEUE_FULL",
                    503);
            }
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
        try
        {
            await foreach (var queued in _queue.Reader.ReadAllAsync(stoppingToken))
            {
                await ProcessAsync(
                    queued,
                    stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Dừng hàng đợi nền an toàn khi hệ thống tắt.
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
                queued.FileOwnerId,
                cancellationToken);
            var extraction = await _pdfTextExtractor.ExtractAsync(
                stream,
                cancellationToken);

            var extractionMessage = extraction.HasSkippedEmptyPages
                ? $"Đã đọc {extraction.ExtractedPageCount}/{extraction.PageCount} trang có văn bản (bỏ qua trang trống/scan); đang phân tích bằng Ollama local"
                : $"Đã đọc {extraction.PageCount} trang; đang phân tích bằng Ollama local";

            Update(
                queued.JobId,
                AIProcessingJobStatus.Processing,
                55,
                extractionMessage);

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
            Update(
                queued.JobId,
                AIProcessingJobStatus.Failed,
                100,
                "Tác vụ phân tích AI đã bị hủy.",
                errorCode: "AI_JOB_CANCELLED");
            throw;
        }
        catch (KeyNotFoundException)
        {
            Update(
                queued.JobId,
                AIProcessingJobStatus.Failed,
                100,
                "Không tìm thấy tài liệu PDF để xử lý.",
                errorCode: "DOCUMENT_NOT_FOUND");

            _logger.LogWarning(
                "AI job {JobId} aborted because document {DocumentId} no longer exists.",
                queued.JobId,
                queued.DocumentId);
        }
        catch (Exception exception)
        {
            var (errorCode, errorMessage) = exception is UserFriendlyException userError
                ? (userError.ErrorCode ?? "AI_PROCESSING_FAILED", userError.Message)
                : ("AI_PROCESSING_FAILED", "Xử lý thất bại do lỗi hệ thống.");

            Update(
                queued.JobId,
                AIProcessingJobStatus.Failed,
                100,
                errorMessage,
                errorCode: errorCode);

            _logger.LogError(
                exception,
                "AI job {JobId} failed for document {DocumentId} with code {ErrorCode}.",
                queued.JobId,
                queued.DocumentId,
                errorCode);
        }
        finally
        {
            lock (_enqueueGate)
            {
                _activeDocumentJobs.TryRemove(
                    new KeyValuePair<string, Guid>(queued.ActiveKey, queued.JobId));
                CleanupExpiredJobs();
            }
        }
    }

    private void CleanupExpiredJobs()
    {
        var cutoff = DateTime.UtcNow - CompletedJobTtl;

        foreach (var pair in _jobs)
        {
            if (IsTerminal(pair.Value.Status) &&
                pair.Value.UpdatedAtUtc < cutoff)
            {
                _jobs.TryRemove(pair.Key, out _);
            }
        }

        if (_jobs.Count <= MaxStoredJobs)
        {
            return;
        }

        var overflow = _jobs.Count - MaxStoredJobs;
        var oldestTerminalJobIds = _jobs.Values
            .Where(job => IsTerminal(job.Status))
            .OrderBy(job => job.UpdatedAtUtc)
            .Take(overflow)
            .Select(job => job.Id)
            .ToList();

        foreach (var id in oldestTerminalJobIds)
        {
            _jobs.TryRemove(id, out _);
        }
    }

    private static bool IsTerminal(AIProcessingJobStatus status) =>
        status is AIProcessingJobStatus.Completed or AIProcessingJobStatus.Failed;

    private static string BuildActiveKey(Guid ownerId, string documentId) =>
        $"{ownerId:N}:{documentId}";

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
        Guid RequesterId,
        Guid FileOwnerId,
        string ActiveKey);
}
