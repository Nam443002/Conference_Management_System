using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.Core.Domain.Documents;
using ConferenceAI.Core.Infrastructure.AIProcessing;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace ConferenceAI.Infrastructure.Tests;

public sealed class AIProcessingJobServiceTests
{
    private static ServiceProvider BuildProvider(string dbName)
    {
        var services = new ServiceCollection();
        services.AddDbContext<ConferenceDbContext>(options =>
            options.UseInMemoryDatabase(dbName));
        return services.BuildServiceProvider();
    }

    private static AIProcessingJobService CreateService(
        Guid ownerId,
        ServiceProvider provider,
        IPdfTextExtractor? extractor = null,
        IDocumentAIAnalyzer? analyzer = null) =>
        new(
            new FakeFileStorage(ownerId),
            extractor ?? new FakePdfExtractor(),
            analyzer ?? new FakeAnalyzer(),
            provider.GetRequiredService<IServiceScopeFactory>(),
            NullLogger<AIProcessingJobService>.Instance);

    [Fact]
    public async Task EnqueueAsync_ProcessesPdfAndStoresCompletedResult()
    {
        var ownerId = Guid.NewGuid();
        using var provider = BuildProvider(Guid.NewGuid().ToString("N"));
        var service = CreateService(ownerId, provider);

        await service.StartAsync(CancellationToken.None);
        try
        {
            var queued = await service.EnqueueAsync(
                "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                ownerId);

            AIProcessingJobDto? current = null;
            for (var attempt = 0; attempt < 100; attempt++)
            {
                current = await service.GetAsync(
                    queued.Id,
                    ownerId);
                if (current?.Status == AIProcessingJobStatus.Completed)
                {
                    break;
                }

                await Task.Delay(10);
            }

            Assert.NotNull(current);
            Assert.Equal(AIProcessingJobStatus.Completed, current.Status);
            Assert.Equal(100, current.Progress);
            Assert.Equal("minutes", current.Result?.DocumentType);
            Assert.Null(await service.GetAsync(queued.Id, Guid.NewGuid()));
        }
        finally
        {
            await service.StopAsync(CancellationToken.None);
            service.Dispose();
        }
    }

    [Fact]
    public async Task EnqueueAsync_SameActiveDocument_ReturnsExistingJob()
    {
        var ownerId = Guid.NewGuid();
        using var provider = BuildProvider(Guid.NewGuid().ToString("N"));
        var service = CreateService(ownerId, provider);

        // Chưa gọi StartAsync nên job sẽ ở trạng thái Queued
        var first = await service.EnqueueAsync(
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            ownerId);
        var second = await service.EnqueueAsync(
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            ownerId);

        Assert.Equal(first.Id, second.Id);
        service.Dispose();
    }

    [Fact]
    public async Task EnqueueAsync_ConcurrentCallsForSameDocument_CreatesSingleJob()
    {
        var ownerId = Guid.NewGuid();
        using var provider = BuildProvider(Guid.NewGuid().ToString("N"));
        var service = CreateService(ownerId, provider);

        var tasks = Enumerable.Range(0, 5)
            .Select(_ => service.EnqueueAsync(
                "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                ownerId));
        var jobs = await Task.WhenAll(tasks);

        Assert.Single(jobs.Select(j => j.Id).Distinct());
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
        Assert.Equal(1, await db.AIProcessingJobs.CountAsync());
        service.Dispose();
    }

    [Fact]
    public async Task CompletedResult_PersistsAcrossServiceRestart()
    {
        var ownerId = Guid.NewGuid();
        const string documentId = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
        using var provider = BuildProvider(Guid.NewGuid().ToString("N"));
        var firstService = CreateService(ownerId, provider);

        Guid jobId;
        await firstService.StartAsync(CancellationToken.None);
        try
        {
            var queued = await firstService.EnqueueAsync(documentId, ownerId);
            jobId = queued.Id;

            for (var attempt = 0; attempt < 100; attempt++)
            {
                var current = await firstService.GetAsync(jobId, ownerId);
                if (current?.Status == AIProcessingJobStatus.Completed)
                {
                    break;
                }

                await Task.Delay(10);
            }
        }
        finally
        {
            await firstService.StopAsync(CancellationToken.None);
            firstService.Dispose();
        }

        // Tạo instance mới mô phỏng sau khi restart backend
        using var restartedService = CreateService(ownerId, provider);
        var persistedById = await restartedService.GetAsync(jobId, ownerId);
        var persistedLatest = await restartedService.GetLatestByDocumentAsync(documentId, ownerId);

        Assert.NotNull(persistedById);
        Assert.Equal(AIProcessingJobStatus.Completed, persistedById.Status);
        Assert.Equal("Tóm tắt", persistedById.Result?.Summary);
        Assert.NotNull(persistedLatest);
        Assert.Equal(jobId, persistedLatest.Id);
    }

    [Fact]
    public async Task StartAsync_RecoversInterruptedProcessingJobFromDatabase()
    {
        var ownerId = Guid.NewGuid();
        const string documentId = "cccccccccccccccccccccccccccccccc";
        using var provider = BuildProvider(Guid.NewGuid().ToString("N"));

        Guid seededJobId;
        using (var scope = provider.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
            var job = new AIProcessingJob(documentId, ownerId);
            job.MarkProcessing(55, "Đang xử lý trước khi restart");
            db.AIProcessingJobs.Add(job);
            await db.SaveChangesAsync();
            seededJobId = job.Id;
        }

        var service = CreateService(ownerId, provider);
        await service.StartAsync(CancellationToken.None);
        try
        {
            AIProcessingJobDto? current = null;
            for (var attempt = 0; attempt < 100; attempt++)
            {
                current = await service.GetAsync(seededJobId, ownerId);
                if (current?.Status == AIProcessingJobStatus.Completed)
                {
                    break;
                }

                await Task.Delay(10);
            }

            Assert.NotNull(current);
            Assert.Equal(AIProcessingJobStatus.Completed, current.Status);
            Assert.Equal("minutes", current.Result?.DocumentType);
        }
        finally
        {
            await service.StopAsync(CancellationToken.None);
            service.Dispose();
        }
    }

    [Fact]
    public async Task ProcessAsync_UserFriendlyException_PreservesDetailedMessage()
    {
        var ownerId = Guid.NewGuid();
        using var provider = BuildProvider(Guid.NewGuid().ToString("N"));
        var service = CreateService(ownerId, provider, new FailingPdfExtractor());

        await service.StartAsync(CancellationToken.None);
        try
        {
            var queued = await service.EnqueueAsync(
                "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                ownerId);

            AIProcessingJobDto? current = null;
            for (var attempt = 0; attempt < 100; attempt++)
            {
                current = await service.GetAsync(queued.Id, ownerId);
                if (current?.Status == AIProcessingJobStatus.Failed)
                {
                    break;
                }

                await Task.Delay(10);
            }

            Assert.NotNull(current);
            Assert.Equal(AIProcessingJobStatus.Failed, current.Status);
            Assert.Equal("PDF_TEXT_EMPTY", current.ErrorCode);
            Assert.Equal("PDF scan cần OCR trước khi phân tích.", current.Message);
        }
        finally
        {
            await service.StopAsync(CancellationToken.None);
            service.Dispose();
        }
    }

    [Fact]
    public async Task ProcessAsync_DocumentDeletedBeforeRead_SetsDocumentNotFoundError()
    {
        var ownerId = Guid.NewGuid();
        using var provider = BuildProvider(Guid.NewGuid().ToString("N"));
        var service = new AIProcessingJobService(
            new DisappearingFileStorage(ownerId),
            new FakePdfExtractor(),
            new FakeAnalyzer(),
            provider.GetRequiredService<IServiceScopeFactory>(),
            NullLogger<AIProcessingJobService>.Instance);

        await service.StartAsync(CancellationToken.None);
        try
        {
            var queued = await service.EnqueueAsync(
                "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                ownerId);

            AIProcessingJobDto? current = null;
            for (var attempt = 0; attempt < 100; attempt++)
            {
                current = await service.GetAsync(queued.Id, ownerId);
                if (current?.Status == AIProcessingJobStatus.Failed)
                {
                    break;
                }

                await Task.Delay(10);
            }

            Assert.NotNull(current);
            Assert.Equal(AIProcessingJobStatus.Failed, current.Status);
            Assert.Equal("DOCUMENT_NOT_FOUND", current.ErrorCode);
        }
        finally
        {
            await service.StopAsync(CancellationToken.None);
            service.Dispose();
        }
    }

    private sealed class DisappearingFileStorage(Guid ownerId) : IFileStorageService
    {
        private readonly StoredFileDto _file = new(
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            "deleted.pdf",
            "application/pdf",
            12,
            ownerId,
            DateTime.UtcNow);

        public Task<StoredFileDto> SavePdfAsync(
            UploadedFileDto file,
            Guid requestedOwnerId,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(_file);

        public Task<StoredFileDto?> GetAsync(
            string fileId,
            Guid requestedOwnerId,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<StoredFileDto?>(
                requestedOwnerId == _file.OwnerId ? _file : null);

        public Task<Stream> OpenReadAsync(
            string fileId,
            Guid requestedOwnerId,
            CancellationToken cancellationToken = default) =>
            throw new KeyNotFoundException("Không tìm thấy tài liệu PDF.");

        public Task DeleteAsync(
            string fileId,
            Guid requestedOwnerId,
            CancellationToken cancellationToken = default) =>
            Task.CompletedTask;
    }

    private sealed class FailingPdfExtractor : IPdfTextExtractor
    {
        public Task<PdfExtractionResult> ExtractAsync(
            Stream pdfStream,
            CancellationToken cancellationToken = default) =>
            throw new UserFriendlyException(
                "PDF scan cần OCR trước khi phân tích.",
                "PDF_TEXT_EMPTY",
                422);
    }

    private sealed class FakeFileStorage(Guid ownerId) : IFileStorageService
    {
        public Task<StoredFileDto> SavePdfAsync(
            UploadedFileDto file,
            Guid requestedOwnerId,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new StoredFileDto(
                "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                "meeting.pdf",
                "application/pdf",
                12,
                ownerId,
                DateTime.UtcNow));

        public Task<StoredFileDto?> GetAsync(
            string fileId,
            Guid requestedOwnerId,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<StoredFileDto?>(
                requestedOwnerId == ownerId
                    ? new StoredFileDto(
                        fileId,
                        "meeting.pdf",
                        "application/pdf",
                        12,
                        ownerId,
                        DateTime.UtcNow)
                    : null);

        public Task<Stream> OpenReadAsync(
            string fileId,
            Guid requestedOwnerId,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<Stream>(new MemoryStream(
                "%PDF-1.7\n"u8.ToArray()));

        public Task DeleteAsync(
            string fileId,
            Guid requestedOwnerId,
            CancellationToken cancellationToken = default) =>
            Task.CompletedTask;
    }

    private sealed class FakePdfExtractor : IPdfTextExtractor
    {
        public Task<PdfExtractionResult> ExtractAsync(
            Stream pdfStream,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new PdfExtractionResult(
                1,
                12,
                [new PdfPageText(1, "Nội dung PDF")]));
    }

    private sealed class FakeAnalyzer : IDocumentAIAnalyzer
    {
        public Task<DocumentAnalysisResult> AnalyzeAsync(
            string documentText,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new DocumentAnalysisResult(
                "minutes",
                "vi",
                "Tóm tắt",
                [],
                [],
                [],
                [],
                []));
    }
}
