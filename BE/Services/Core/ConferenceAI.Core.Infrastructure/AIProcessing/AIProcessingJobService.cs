using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Domain.Documents;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using System.Collections.Concurrent;
using System.Text.Json;
using System.Threading.Channels;

namespace ConferenceAI.Core.Infrastructure.AIProcessing;

public sealed class AIProcessingJobService :
    BackgroundService,
    IAIProcessingJobService
{
    private static readonly TimeSpan CompletedJobTtl = TimeSpan.FromMinutes(60);
    private const int MaxStoredJobs = 500;
    private const int MaxExtractionCacheEntries = 32;
    private const int WorkerCount = 2;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    // Fallback in-memory chỉ dùng khi khởi tạo unit test cô lập không truyền IServiceScopeFactory.
    private readonly ConcurrentDictionary<Guid, AIProcessingJobDto> _memoryJobs = new();
    private readonly ConcurrentDictionary<string, Guid> _activeMemoryJobs = new();
    private readonly object _memoryGate = new();

    // shortcut: _enqueueLock only coordinates a single process; add a DB partial unique index + distributed queue if scaling beyond one instance.
    private readonly SemaphoreSlim _enqueueLock = new(1, 1);
    private readonly ConcurrentDictionary<string, PdfExtractionResult> _extractionCache = new();
    private readonly ConcurrentQueue<string> _extractionCacheOrder = new();
    private readonly Channel<QueuedJob> _queue = Channel.CreateBounded<QueuedJob>(
        new BoundedChannelOptions(100)
        {
            FullMode = BoundedChannelFullMode.Wait,
            SingleReader = false,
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
        if (_scopeFactory is null)
        {
            var stored = await _fileStorage.GetAsync(
                    documentId,
                    ownerId,
                    cancellationToken)
                ?? throw new KeyNotFoundException("Không tìm thấy tài liệu PDF.");

            return EnqueueInMemory(documentId, ownerId, stored.OwnerId);
        }

        Guid fileOwnerId;
        StoredFileDto? fileMetadata;
        try
        {
            fileMetadata = await _fileStorage.GetByIdAsync(documentId, cancellationToken);
        }
        catch (NotSupportedException)
        {
            fileMetadata = await _fileStorage.GetAsync(documentId, ownerId, cancellationToken);
        }

        if (fileMetadata is null)
        {
            throw new KeyNotFoundException("Không tìm thấy tài liệu PDF.");
        }

        fileOwnerId = fileMetadata.OwnerId;

        using (var accessScope = _scopeFactory.CreateScope())
        {
            var documentAccess = accessScope.ServiceProvider.GetService<IDocumentAccessService>();
            if (documentAccess is not null)
            {
                if (!await documentAccess.CanReadDocumentAsync(
                        documentId,
                        fileOwnerId,
                        ownerId,
                        cancellationToken))
                {
                    throw new UserFriendlyException(
                        "Bạn không có quyền phân tích tài liệu PDF này.",
                        "FORBIDDEN",
                        403);
                }
            }
            else if (fileOwnerId != ownerId)
            {
                throw new UserFriendlyException(
                    "Bạn không có quyền phân tích tài liệu PDF này.",
                    "FORBIDDEN",
                    403);
            }
        }

        await _enqueueLock.WaitAsync(cancellationToken);
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

            var existingJob = await db.AIProcessingJobs
                .AsNoTracking()
                .Where(job =>
                    job.OwnerId == fileOwnerId &&
                    job.DocumentId == documentId &&
                    (job.Status == AIProcessingJob.StatusQueued ||
                     job.Status == AIProcessingJob.StatusProcessing))
                .OrderByDescending(job => job.CreatedAtUtc)
                .FirstOrDefaultAsync(cancellationToken);

            if (existingJob is not null)
            {
                _logger.LogInformation(
                    "Reusing active AI job {JobId} for document {DocumentId} and owner {OwnerId}.",
                    existingJob.Id,
                    documentId,
                    fileOwnerId);

                return ToDto(existingJob);
            }

            var entity = new AIProcessingJob(documentId, fileOwnerId);
            db.AIProcessingJobs.Add(entity);
            await db.SaveChangesAsync(cancellationToken);

            if (!_queue.Writer.TryWrite(new QueuedJob(
                    entity.Id,
                    documentId,
                    fileOwnerId,
                    ActiveKey: null)))
            {
                db.AIProcessingJobs.Remove(entity);
                await db.SaveChangesAsync(CancellationToken.None);

                throw new UserFriendlyException(
                    "Hàng đợi AI đang đầy. Vui lòng thử lại sau.",
                    "AI_QUEUE_FULL",
                    503);
            }

            _logger.LogInformation(
                "Queued AI job {JobId} for document {DocumentId} and owner {OwnerId}.",
                entity.Id,
                documentId,
                fileOwnerId);

            return ToDto(entity);
        }
        finally
        {
            _enqueueLock.Release();
        }
    }

    public AIProcessingJobDto? Get(
        Guid jobId,
        Guid ownerId)
    {
        if (_scopeFactory is null)
        {
            return _memoryJobs.TryGetValue(jobId, out var job) && job.OwnerId == ownerId
                ? job
                : null;
        }

        return GetAsync(jobId, ownerId).GetAwaiter().GetResult();
    }

    public async Task<AIProcessingJobDto?> GetAsync(
        Guid jobId,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        if (_scopeFactory is null)
        {
            return _memoryJobs.TryGetValue(jobId, out var memJob) && memJob.OwnerId == ownerId
                ? memJob
                : null;
        }

        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var job = await db.AIProcessingJobs
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == jobId, cancellationToken);

        if (job is null)
        {
            return null;
        }

        if (job.OwnerId == ownerId)
        {
            return ToDto(job);
        }

        var documentAccess = scope.ServiceProvider.GetService<IDocumentAccessService>();
        if (documentAccess is not null &&
            await documentAccess.CanReadDocumentAsync(
                job.DocumentId,
                job.OwnerId,
                ownerId,
                cancellationToken))
        {
            return ToDto(job);
        }

        return null;
    }

    public async Task<AIProcessingJobDto?> GetLatestByDocumentAsync(
        string documentId,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        if (_scopeFactory is null)
        {
            return _memoryJobs.Values
                .Where(x => x.DocumentId == documentId && x.OwnerId == ownerId)
                .OrderByDescending(x => x.CreatedAtUtc)
                .FirstOrDefault();
        }

        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var job = await db.AIProcessingJobs
            .AsNoTracking()
            .Where(x => x.DocumentId == documentId)
            .OrderByDescending(x => x.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (job is null)
        {
            return null;
        }

        if (job.OwnerId == ownerId)
        {
            return ToDto(job);
        }

        var documentAccess = scope.ServiceProvider.GetService<IDocumentAccessService>();
        if (documentAccess is not null &&
            await documentAccess.CanReadDocumentAsync(
                job.DocumentId,
                job.OwnerId,
                ownerId,
                cancellationToken))
        {
            return ToDto(job);
        }

        return null;
    }

    public async Task<IReadOnlyDictionary<string, AIProcessingJobDto>> GetLatestByDocumentsAsync(
        IReadOnlyCollection<string> documentIds,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        var ids = documentIds
            .Where(id => !string.IsNullOrWhiteSpace(id))
            .Select(id => id.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(100)
            .ToList();

        if (ids.Count == 0)
        {
            return new Dictionary<string, AIProcessingJobDto>();
        }

        if (_scopeFactory is null)
        {
            return _memoryJobs.Values
                .Where(job => job.OwnerId == ownerId && ids.Contains(job.DocumentId, StringComparer.OrdinalIgnoreCase))
                .GroupBy(job => job.DocumentId, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(
                    group => group.Key,
                    group => group.OrderByDescending(x => x.CreatedAtUtc).First(),
                    StringComparer.OrdinalIgnoreCase);
        }

        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var jobs = await db.AIProcessingJobs
            .AsNoTracking()
            .Where(x => ids.Contains(x.DocumentId))
            .OrderByDescending(x => x.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var latestByDoc = jobs
            .GroupBy(x => x.DocumentId, StringComparer.OrdinalIgnoreCase)
            .Select(group => group.First());

        var documentAccess = scope.ServiceProvider.GetService<IDocumentAccessService>();
        var results = new Dictionary<string, AIProcessingJobDto>(StringComparer.OrdinalIgnoreCase);

        foreach (var job in latestByDoc)
        {
            if (job.OwnerId == ownerId ||
                (documentAccess is not null &&
                 await documentAccess.CanReadDocumentAsync(
                     job.DocumentId,
                     job.OwnerId,
                     ownerId,
                     cancellationToken)))
            {
                results[job.DocumentId] = ToDto(job);
            }
        }

        return results;
    }

    public override void Dispose()
    {
        _enqueueLock.Dispose();
        base.Dispose();
    }

    protected override async Task ExecuteAsync(
        CancellationToken stoppingToken)
    {
        try
        {
            if (_scopeFactory is not null)
            {
                // Xử lý trực tiếp các job phục hồi trước khi đọc channel để tránh deadlock khi số job vượt quá sức chứa channel.
                var recovered = await RecoverPendingJobsAsync(stoppingToken);
                foreach (var item in recovered)
                {
                    await ProcessAsync(item, stoppingToken);
                }
            }

            // Chạy 2 worker song song để 1 PDF scan đang OCR chậm không chặn mọi job khác.
            var workers = Enumerable.Range(0, WorkerCount)
                .Select(_ => ConsumeQueueAsync(stoppingToken));
            await Task.WhenAll(workers);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Dừng hàng đợi nền an toàn khi hệ thống tắt.
        }
    }

    private async Task ConsumeQueueAsync(CancellationToken stoppingToken)
    {
        await foreach (var queued in _queue.Reader.ReadAllAsync(stoppingToken))
        {
            await ProcessAsync(
                queued,
                stoppingToken);
        }
    }

    private AIProcessingJobDto EnqueueInMemory(
        string documentId,
        Guid requesterId,
        Guid fileOwnerId)
    {
        var activeKey = $"{requesterId:N}:{documentId}";
        lock (_memoryGate)
        {
            CleanupExpiredMemoryJobs();

            if (_activeMemoryJobs.TryGetValue(activeKey, out var existingJobId) &&
                _memoryJobs.TryGetValue(existingJobId, out var existingJob) &&
                existingJob.Status is AIProcessingJobStatus.Queued or AIProcessingJobStatus.Processing)
            {
                return existingJob;
            }

            var now = DateTime.UtcNow;
            var job = new AIProcessingJobDto(
                Guid.NewGuid(),
                documentId,
                requesterId,
                AIProcessingJobStatus.Queued,
                0,
                "Đang chờ xử lý",
                null,
                null,
                now,
                now);

            _memoryJobs[job.Id] = job;
            _activeMemoryJobs[activeKey] = job.Id;

            if (!_queue.Writer.TryWrite(new QueuedJob(
                    job.Id,
                    documentId,
                    fileOwnerId,
                    activeKey)))
            {
                _memoryJobs.TryRemove(job.Id, out _);
                _activeMemoryJobs.TryRemove(
                    new KeyValuePair<string, Guid>(activeKey, job.Id));

                throw new UserFriendlyException(
                    "Hàng đợi AI đang đầy. Vui lòng thử lại sau.",
                    "AI_QUEUE_FULL",
                    503);
            }

            return job;
        }
    }

    private async Task<List<QueuedJob>> RecoverPendingJobsAsync(CancellationToken stoppingToken)
    {
        try
        {
            using var scope = _scopeFactory!.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

            var jobs = await db.AIProcessingJobs
                .Where(job =>
                    job.Status == AIProcessingJob.StatusQueued ||
                    job.Status == AIProcessingJob.StatusProcessing)
                .OrderBy(job => job.CreatedAtUtc)
                .ToListAsync(stoppingToken);

            var modified = false;
            foreach (var job in jobs)
            {
                if (job.Status == AIProcessingJob.StatusProcessing)
                {
                    job.ResetToQueued(
                        "Đang chờ xử lý lại sau khi khởi động lại hệ thống");
                    modified = true;
                }
            }

            if (modified)
            {
                await db.SaveChangesAsync(stoppingToken);
            }

            if (jobs.Count > 0)
            {
                _logger.LogInformation(
                    "Recovered {Count} pending AI processing job(s) from database.",
                    jobs.Count);
            }

            return jobs
                .Select(job => new QueuedJob(
                    job.Id,
                    job.DocumentId,
                    job.OwnerId,
                    ActiveKey: null))
                .ToList();
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception exception)
        {
            _logger.LogError(
                exception,
                "Failed to recover pending AI processing jobs on startup.");
            return [];
        }
    }

    private async Task ProcessAsync(
        QueuedJob queued,
        CancellationToken cancellationToken)
    {
        await UpdateStateAsync(
            queued.JobId,
            AIProcessingJobStatus.Processing,
            10,
            "Đang đọc PDF",
            result: null,
            errorCode: null,
            cancellationToken);

        try
        {
            await using var stream = await _fileStorage.OpenReadAsync(
                queued.DocumentId,
                queued.FileOwnerId,
                cancellationToken);

            PdfExtractionResult extraction;
            if (!_extractionCache.TryGetValue(queued.DocumentId, out extraction!))
            {
                extraction = await _pdfTextExtractor.ExtractAsync(
                    stream,
                    cancellationToken);
                CacheExtraction(queued.DocumentId, extraction);
            }

            var extractionMessage = extraction.HasSkippedEmptyPages
                ? $"Đã đọc {extraction.ExtractedPageCount}/{extraction.PageCount} trang có văn bản (bỏ qua trang trống/scan); đang phân tích bằng Ollama"
                : $"Đã đọc {extraction.PageCount} trang; đang phân tích bằng Ollama";

            await UpdateStateAsync(
                queued.JobId,
                AIProcessingJobStatus.Processing,
                55,
                extractionMessage,
                result: null,
                errorCode: null,
                cancellationToken);

            var result = await _documentAIAnalyzer.AnalyzeAsync(
                extraction.FullText,
                cancellationToken);

            await UpdateStateAsync(
                queued.JobId,
                AIProcessingJobStatus.Completed,
                100,
                "Hoàn tất",
                result,
                errorCode: null,
                CancellationToken.None);

            _logger.LogInformation(
                "Completed AI job {JobId} for document {DocumentId}.",
                queued.JobId,
                queued.DocumentId);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            if (_scopeFactory is null)
            {
                UpdateMemoryJob(
                    queued.JobId,
                    AIProcessingJobStatus.Failed,
                    100,
                    "Tác vụ phân tích AI đã bị hủy.",
                    result: null,
                    errorCode: "AI_JOB_CANCELLED");
            }
            // Với DB mode, giữ trạng thái Processing để lần khởi động lại sau tự phục hồi.
            throw;
        }
        catch (KeyNotFoundException)
        {
            _extractionCache.TryRemove(queued.DocumentId, out _);

            await UpdateStateAsync(
                queued.JobId,
                AIProcessingJobStatus.Failed,
                100,
                "Không tìm thấy tài liệu PDF để xử lý.",
                result: null,
                errorCode: "DOCUMENT_NOT_FOUND",
                CancellationToken.None);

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

            await UpdateStateAsync(
                queued.JobId,
                AIProcessingJobStatus.Failed,
                100,
                errorMessage,
                result: null,
                errorCode,
                CancellationToken.None);

            _logger.LogError(
                exception,
                "AI job {JobId} failed for document {DocumentId} with code {ErrorCode}.",
                queued.JobId,
                queued.DocumentId,
                errorCode);
        }
        finally
        {
            if (queued.ActiveKey is not null)
            {
                lock (_memoryGate)
                {
                    _activeMemoryJobs.TryRemove(
                        new KeyValuePair<string, Guid>(queued.ActiveKey, queued.JobId));
                    CleanupExpiredMemoryJobs();
                }
            }
        }
    }

    private async Task UpdateStateAsync(
        Guid jobId,
        AIProcessingJobStatus status,
        int progress,
        string message,
        DocumentAnalysisResult? result,
        string? errorCode,
        CancellationToken cancellationToken)
    {
        if (_scopeFactory is null)
        {
            UpdateMemoryJob(jobId, status, progress, message, result, errorCode);
            return;
        }

        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var job = await db.AIProcessingJobs
            .FirstOrDefaultAsync(x => x.Id == jobId, cancellationToken);

        if (job is null)
        {
            _logger.LogWarning("AI job {JobId} no longer exists in database.", jobId);
            return;
        }

        switch (status)
        {
            case AIProcessingJobStatus.Processing:
                job.MarkProcessing(progress, message);
                break;
            case AIProcessingJobStatus.Completed:
                job.MarkCompleted(JsonSerializer.Serialize(result, JsonOptions), message);
                break;
            case AIProcessingJobStatus.Failed:
                job.MarkFailed(errorCode ?? "AI_PROCESSING_FAILED", message);
                break;
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private void UpdateMemoryJob(
        Guid jobId,
        AIProcessingJobStatus status,
        int progress,
        string message,
        DocumentAnalysisResult? result,
        string? errorCode)
    {
        _memoryJobs.AddOrUpdate(
            jobId,
            _ => throw new InvalidOperationException($"Không tìm thấy AI job {jobId}."),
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

    private void CleanupExpiredMemoryJobs()
    {
        var cutoff = DateTime.UtcNow - CompletedJobTtl;

        foreach (var pair in _memoryJobs)
        {
            if (IsTerminal(pair.Value.Status) &&
                pair.Value.UpdatedAtUtc < cutoff)
            {
                _memoryJobs.TryRemove(pair.Key, out _);
            }
        }

        if (_memoryJobs.Count <= MaxStoredJobs)
        {
            return;
        }

        var overflow = _memoryJobs.Count - MaxStoredJobs;
        var oldestTerminalJobIds = _memoryJobs.Values
            .Where(job => IsTerminal(job.Status))
            .OrderBy(job => job.UpdatedAtUtc)
            .Take(overflow)
            .Select(job => job.Id)
            .ToList();

        foreach (var id in oldestTerminalJobIds)
        {
            _memoryJobs.TryRemove(id, out _);
        }
    }

    private void CacheExtraction(
        string documentId,
        PdfExtractionResult extraction)
    {
        if (_extractionCache.TryAdd(documentId, extraction))
        {
            _extractionCacheOrder.Enqueue(documentId);
            while (_extractionCache.Count > MaxExtractionCacheEntries &&
                   _extractionCacheOrder.TryDequeue(out var oldestKey))
            {
                _extractionCache.TryRemove(oldestKey, out _);
            }
        }
        else
        {
            _extractionCache[documentId] = extraction;
        }
    }

    private static bool IsTerminal(AIProcessingJobStatus status) =>
        status is AIProcessingJobStatus.Completed or AIProcessingJobStatus.Failed;

    private static AIProcessingJobDto ToDto(AIProcessingJob job)
    {
        var status = Enum.TryParse<AIProcessingJobStatus>(
            job.Status,
            ignoreCase: true,
            out var parsed)
            ? parsed
            : AIProcessingJobStatus.Failed;

        DocumentAnalysisResult? result = null;
        if (!string.IsNullOrWhiteSpace(job.ResultJson))
        {
            result = JsonSerializer.Deserialize<DocumentAnalysisResult>(
                job.ResultJson,
                JsonOptions);
        }

        return new AIProcessingJobDto(
            job.Id,
            job.DocumentId,
            job.OwnerId,
            status,
            job.Progress,
            job.Message,
            result,
            job.ErrorCode,
            job.CreatedAtUtc,
            job.UpdatedAtUtc);
    }

    private sealed record QueuedJob(
        Guid JobId,
        string DocumentId,
        Guid FileOwnerId,
        string? ActiveKey);
}
