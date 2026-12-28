using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.Core.Domain.Documents;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using System.Text.Json;
using System.Threading.Channels;

namespace ConferenceAI.Core.Infrastructure.AIProcessing;

public sealed class AIProcessingJobService :
    BackgroundService,
    IAIProcessingJobService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    // shortcut: _enqueueLock only coordinates a single process; add a DB partial unique index + distributed queue if scaling beyond one instance.
    private readonly SemaphoreSlim _enqueueLock = new(1, 1);
    private readonly Channel<QueuedJob> _queue = Channel.CreateBounded<QueuedJob>(
        new BoundedChannelOptions(100)
        {
            FullMode = BoundedChannelFullMode.Wait,
            SingleReader = true,
            SingleWriter = false
        });
    private readonly IFileStorageService _fileStorage;
    private readonly IDocumentAccessService? _documentAccess;
    private readonly IPdfTextExtractor _pdfTextExtractor;
    private readonly IDocumentAIAnalyzer _documentAIAnalyzer;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<AIProcessingJobService> _logger;

    public AIProcessingJobService(
        IFileStorageService fileStorage,
        IPdfTextExtractor pdfTextExtractor,
        IDocumentAIAnalyzer documentAIAnalyzer,
        IServiceScopeFactory scopeFactory,
        ILogger<AIProcessingJobService> logger,
        IDocumentAccessService? documentAccess = null)
    {
        _fileStorage = fileStorage;
        _pdfTextExtractor = pdfTextExtractor;
        _documentAIAnalyzer = documentAIAnalyzer;
        _scopeFactory = scopeFactory;
        _logger = logger;
        _documentAccess = documentAccess;
    }

    public async Task<AIProcessingJobDto> EnqueueAsync(
        string documentId,
        Guid ownerId,
        bool canAccessAll = false,
        CancellationToken cancellationToken = default)
    {
        Guid? resolvedOwnerId = _documentAccess is not null
            ? (await _documentAccess.GetAccessibleAsync(
                documentId,
                ownerId,
                canAccessAll,
                cancellationToken))?.OwnerId
            : (await _fileStorage.GetAsync(
                documentId,
                ownerId,
                cancellationToken))?.OwnerId;

        if (resolvedOwnerId is null)
        {
            throw new KeyNotFoundException(
                "Không tìm thấy tài liệu PDF.");
        }

        // Lưu job theo chủ sở hữu tài liệu để cả Author và Reviewer/Admin dùng chung kết quả.
        var documentOwnerId = resolvedOwnerId.Value;

        await _enqueueLock.WaitAsync(cancellationToken);
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

            var existingJob = await db.AIProcessingJobs
                .AsNoTracking()
                .Where(job =>
                    job.OwnerId == documentOwnerId &&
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
                    documentOwnerId);

                return ToDto(existingJob);
            }

            var entity = new AIProcessingJob(documentId, documentOwnerId);
            db.AIProcessingJobs.Add(entity);
            await db.SaveChangesAsync(cancellationToken);

            if (!_queue.Writer.TryWrite(new QueuedJob(
                    entity.Id,
                    documentId,
                    documentOwnerId)))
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
                documentOwnerId);

            return ToDto(entity);
        }
        finally
        {
            _enqueueLock.Release();
        }
    }

    public async Task<AIProcessingJobDto?> GetAsync(
        Guid jobId,
        Guid ownerId,
        bool canAccessAll = false,
        CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var job = await db.AIProcessingJobs
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.Id == jobId && (canAccessAll || x.OwnerId == ownerId),
                cancellationToken);

        return job is null ? null : ToDto(job);
    }

    public async Task<AIProcessingJobDto?> GetLatestByDocumentAsync(
        string documentId,
        Guid ownerId,
        bool canAccessAll = false,
        CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var job = await db.AIProcessingJobs
            .AsNoTracking()
            .Where(x => x.DocumentId == documentId && (canAccessAll || x.OwnerId == ownerId))
            .OrderByDescending(x => x.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        return job is null ? null : ToDto(job);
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
            // Xử lý trực tiếp các job phục hồi trước khi đọc channel để tránh deadlock khi số job vượt quá sức chứa channel.
            var recovered = await RecoverPendingJobsAsync(stoppingToken);
            foreach (var item in recovered)
            {
                await ProcessAsync(item, stoppingToken);
            }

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

    private async Task<List<QueuedJob>> RecoverPendingJobsAsync(CancellationToken stoppingToken)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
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
                    job.OwnerId))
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
        await UpdateJobAsync(
            queued.JobId,
            job => job.MarkProcessing(10, "Đang đọc PDF"),
            cancellationToken);

        try
        {
            await using var stream = await _fileStorage.OpenReadAsync(
                queued.DocumentId,
                queued.OwnerId,
                cancellationToken);
            var extraction = await _pdfTextExtractor.ExtractAsync(
                stream,
                cancellationToken);

            var extractionMessage = extraction.HasSkippedEmptyPages
                ? $"Đã đọc {extraction.ExtractedPageCount}/{extraction.PageCount} trang có văn bản (bỏ qua trang trống/scan); đang phân tích bằng Ollama"
                : $"Đã đọc {extraction.PageCount} trang; đang phân tích bằng Ollama";

            await UpdateJobAsync(
                queued.JobId,
                job => job.MarkProcessing(55, extractionMessage),
                cancellationToken);

            var result = await _documentAIAnalyzer.AnalyzeAsync(
                extraction.FullText,
                cancellationToken);

            var resultJson = JsonSerializer.Serialize(result, JsonOptions);

            await UpdateJobAsync(
                queued.JobId,
                job => job.MarkCompleted(resultJson, "Hoàn tất"),
                CancellationToken.None);

            _logger.LogInformation(
                "Completed AI job {JobId} for document {DocumentId}.",
                queued.JobId,
                queued.DocumentId);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // Giữ trạng thái Processing để lần khởi động lại sau tự phục hồi.
            throw;
        }
        catch (KeyNotFoundException)
        {
            await UpdateJobAsync(
                queued.JobId,
                job => job.MarkFailed(
                    "DOCUMENT_NOT_FOUND",
                    "Không tìm thấy tài liệu PDF để xử lý."),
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

            await UpdateJobAsync(
                queued.JobId,
                job => job.MarkFailed(errorCode, errorMessage),
                CancellationToken.None);

            _logger.LogError(
                exception,
                "AI job {JobId} failed for document {DocumentId} with code {ErrorCode}.",
                queued.JobId,
                queued.DocumentId,
                errorCode);
        }
    }

    private async Task UpdateJobAsync(
        Guid jobId,
        Action<AIProcessingJob> update,
        CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var job = await db.AIProcessingJobs
            .FirstOrDefaultAsync(x => x.Id == jobId, cancellationToken);

        if (job is null)
        {
            _logger.LogWarning("AI job {JobId} no longer exists in database.", jobId);
            return;
        }

        update(job);
        await db.SaveChangesAsync(cancellationToken);
    }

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
        Guid OwnerId);
}
