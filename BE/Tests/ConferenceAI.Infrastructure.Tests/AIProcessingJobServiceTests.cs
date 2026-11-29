using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.Core.Infrastructure.AIProcessing;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.Extensions.Logging.Abstractions;

namespace ConferenceAI.Infrastructure.Tests;

public sealed class AIProcessingJobServiceTests
{
    [Fact]
    public async Task EnqueueAsync_ProcessesPdfAndStoresCompletedResult()
    {
        var ownerId = Guid.NewGuid();
        var service = new AIProcessingJobService(
            new FakeFileStorage(ownerId),
            new FakePdfExtractor(),
            new FakeAnalyzer(),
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
                current = service.Get(
                    queued.Id,
                    ownerId);
                if (current?.Status == AIProcessingJobStatus.Completed)
                {
                    break;
                }

                await Task.Delay(10);
            }

            Assert.NotNull(current);
            Assert.Equal(
                AIProcessingJobStatus.Completed,
                current.Status);
            Assert.Equal(100, current.Progress);
            Assert.Equal("minutes", current.Result?.DocumentType);
            Assert.Null(service.Get(
                queued.Id,
                Guid.NewGuid()));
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
        var service = new AIProcessingJobService(
            new FakeFileStorage(ownerId),
            new FakePdfExtractor(),
            new FakeAnalyzer(),
            NullLogger<AIProcessingJobService>.Instance);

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
    public async Task ProcessAsync_UserFriendlyException_PreservesDetailedMessage()
    {
        var ownerId = Guid.NewGuid();
        var service = new AIProcessingJobService(
            new FakeFileStorage(ownerId),
            new FailingPdfExtractor(),
            new FakeAnalyzer(),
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
                current = service.Get(queued.Id, ownerId);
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
    public async Task EnqueueAsync_ConcurrentCallsForSameDocument_DeduplicateToSingleJob()
    {
        var ownerId = Guid.NewGuid();
        var service = new AIProcessingJobService(
            new FakeFileStorage(ownerId),
            new FakePdfExtractor(),
            new FakeAnalyzer(),
            NullLogger<AIProcessingJobService>.Instance);

        var tasks = Enumerable.Range(0, 10)
            .Select(_ => service.EnqueueAsync(
                "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                ownerId));

        var jobs = await Task.WhenAll(tasks);
        var distinctIds = jobs.Select(job => job.Id).Distinct().ToList();

        Assert.Single(distinctIds);
        service.Dispose();
    }

    [Fact]
    public async Task ProcessAsync_DocumentDeletedBeforeRead_SetsDocumentNotFoundError()
    {
        var ownerId = Guid.NewGuid();
        var service = new AIProcessingJobService(
            new DisappearingFileStorage(ownerId),
            new FakePdfExtractor(),
            new FakeAnalyzer(),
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
                current = service.Get(queued.Id, ownerId);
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
            throw new ConferenceAI.ApplicationBase.Exceptions.UserFriendlyException(
                "PDF scan cần OCR trước khi phân tích.",
                "PDF_TEXT_EMPTY",
                422);
    }

    private sealed class FakeFileStorage(Guid ownerId) : IFileStorageService
    {
        private readonly StoredFileDto _file = new(
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            "meeting.pdf",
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
                requestedOwnerId == _file.OwnerId
                    ? _file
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
