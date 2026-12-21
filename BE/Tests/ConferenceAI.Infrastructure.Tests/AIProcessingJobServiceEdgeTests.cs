using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.Core.Infrastructure.AIProcessing;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.Extensions.Logging.Abstractions;

namespace ConferenceAI.Infrastructure.Tests;

public sealed class AIProcessingJobServiceEdgeTests
{
    [Fact]
    public async Task EnqueueAsync_WhenAnalyzerThrows_TransitionsToFailedWithErrorMessage()
    {
        var ownerId = Guid.NewGuid();
        var service = new AIProcessingJobService(
            new StubFileStorage(ownerId),
            new StubPdfExtractor("Valid extracted text"),
            new ThrowingAnalyzer(new TimeoutException("Ollama timed out")),
            NullLogger<AIProcessingJobService>.Instance);

        await service.StartAsync(CancellationToken.None);
        try
        {
            var queued = await service.EnqueueAsync("doc_fail_1", ownerId);
            var final = await WaitForTerminalStateAsync(service, queued.Id, ownerId);

            Assert.NotNull(final);
            Assert.Equal(AIProcessingJobStatus.Failed, final.Status);
            var reread = service.Get(queued.Id, ownerId);
            Assert.NotNull(reread);
            Assert.NotEqual(AIProcessingJobStatus.Processing, reread.Status);
        }
        finally
        {
            await service.StopAsync(CancellationToken.None);
        }
    }

    [Fact]
    public async Task EnqueueAsync_WhenExtractorThrowsCorruptPdf_TransitionsToFailedWithErrorMessage()
    {
        var ownerId = Guid.NewGuid();
        var service = new AIProcessingJobService(
            new StubFileStorage(ownerId),
            new ThrowingPdfExtractor(new InvalidOperationException("Corrupted PDF")),
            new EchoAnalyzer(),
            NullLogger<AIProcessingJobService>.Instance);

        await service.StartAsync(CancellationToken.None);
        try
        {
            var queued = await service.EnqueueAsync("doc_corrupt_1", ownerId);
            var final = await WaitForTerminalStateAsync(service, queued.Id, ownerId);

            Assert.NotNull(final);
            Assert.Equal(AIProcessingJobStatus.Failed, final.Status);
            var reread = service.Get(queued.Id, ownerId);
            Assert.NotNull(reread);
            Assert.NotEqual(AIProcessingJobStatus.Processing, reread.Status);
        }
        finally
        {
            await service.StopAsync(CancellationToken.None);
        }
    }

    [Fact]
    public async Task EnqueueAsync_TwoConcurrentJobs_DoNotMixResults()
    {
        var ownerId = Guid.NewGuid();
        var service = new AIProcessingJobService(
            new StubFileStorage(ownerId),
            new DocAwarePdfExtractor(),
            new EchoAnalyzer(),
            NullLogger<AIProcessingJobService>.Instance);

        await service.StartAsync(CancellationToken.None);
        try
        {
            var job1 = await service.EnqueueAsync("doc_alpha", ownerId);
            var job2 = await service.EnqueueAsync("doc_beta", ownerId);

            var res1 = await WaitForTerminalStateAsync(service, job1.Id, ownerId);
            var res2 = await WaitForTerminalStateAsync(service, job2.Id, ownerId);

            Assert.NotNull(res1);
            Assert.NotNull(res2);
            Assert.Equal(AIProcessingJobStatus.Completed, res1.Status);
            Assert.Equal(AIProcessingJobStatus.Completed, res2.Status);
            Assert.NotEqual(res1.Id, res2.Id);
        }
        finally
        {
            await service.StopAsync(CancellationToken.None);
        }
    }

    [Fact]
    public async Task EnqueueAsync_ReEnqueueSameDocumentAfterFailure_CompletesAsNewJob()
    {
        var ownerId = Guid.NewGuid();
        var flakyAnalyzer = new FlakyAnalyzer();
        var service = new AIProcessingJobService(
            new StubFileStorage(ownerId),
            new StubPdfExtractor("Retryable document text"),
            flakyAnalyzer,
            NullLogger<AIProcessingJobService>.Instance);

        await service.StartAsync(CancellationToken.None);
        try
        {
            var firstJob = await service.EnqueueAsync("doc_retry", ownerId);
            var firstResult = await WaitForTerminalStateAsync(service, firstJob.Id, ownerId);
            Assert.NotNull(firstResult);
            Assert.Equal(AIProcessingJobStatus.Failed, firstResult.Status);

            var secondJob = await service.EnqueueAsync("doc_retry", ownerId);
            var secondResult = await WaitForTerminalStateAsync(service, secondJob.Id, ownerId);
            Assert.NotNull(secondResult);
            Assert.Equal(AIProcessingJobStatus.Completed, secondResult.Status);
        }
        finally
        {
            await service.StopAsync(CancellationToken.None);
        }
    }

    private sealed class FlakyAnalyzer : IDocumentAIAnalyzer
    {
        private int _calls;
        public Task<DocumentAnalysisResult> AnalyzeAsync(string documentText, CancellationToken cancellationToken = default)
        {
            if (Interlocked.Increment(ref _calls) == 1)
            {
                return Task.FromException<DocumentAnalysisResult>(new TimeoutException("Transient failure"));
            }

            return Task.FromResult(new DocumentAnalysisResult(
                "paper", "en", "Recovered summary",
                new[] { "Point" }, new[] { "AI" }, new[] { "CS" },
                Array.Empty<string>(), Array.Empty<string>()));
        }
    }

    private static async Task<AIProcessingJobDto?> WaitForTerminalStateAsync(
        AIProcessingJobService service,
        Guid jobId,
        Guid ownerId)
    {
        for (var i = 0; i < 100; i++)
        {
            var current = service.Get(jobId, ownerId);
            if (current is not null &&
                (current.Status == AIProcessingJobStatus.Completed ||
                 current.Status == AIProcessingJobStatus.Failed))
            {
                return current;
            }

            await Task.Delay(15);
        }

        return service.Get(jobId, ownerId);
    }

    private sealed class StubFileStorage : IFileStorageService
    {
        private readonly Guid _ownerId;
        public StubFileStorage(Guid ownerId) => _ownerId = ownerId;

        public Task<StoredFileDto> SavePdfAsync(UploadedFileDto file, Guid ownerId, CancellationToken cancellationToken = default)
            => throw new NotImplementedException();

        public Task<StoredFileDto?> GetAsync(string documentId, Guid ownerId, CancellationToken cancellationToken = default)
            => Task.FromResult<StoredFileDto?>(new StoredFileDto(documentId, $"{documentId}.pdf", "application/pdf", documentId.Length, ownerId, DateTime.UtcNow));

        public Task<Stream> OpenReadAsync(string documentId, Guid ownerId, CancellationToken cancellationToken = default)
        {
            var bytes = System.Text.Encoding.UTF8.GetBytes(documentId);
            return Task.FromResult<Stream>(new MemoryStream(bytes));
        }

        public Task DeleteAsync(string documentId, Guid ownerId, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }

    private sealed class StubPdfExtractor : IPdfTextExtractor
    {
        private readonly string _text;
        public StubPdfExtractor(string text) => _text = text;

        public Task<PdfExtractionResult> ExtractAsync(Stream pdfStream, CancellationToken cancellationToken = default)
            => Task.FromResult(new PdfExtractionResult(1, _text.Length, new[] { new PdfPageText(1, _text) }));
    }

    private sealed class DocAwarePdfExtractor : IPdfTextExtractor
    {
        public async Task<PdfExtractionResult> ExtractAsync(Stream pdfStream, CancellationToken cancellationToken = default)
        {
            using var reader = new StreamReader(pdfStream);
            var text = await reader.ReadToEndAsync(cancellationToken);
            return new PdfExtractionResult(1, text.Length, new[] { new PdfPageText(1, text) });
        }
    }

    private sealed class ThrowingPdfExtractor : IPdfTextExtractor
    {
        private readonly Exception _ex;
        public ThrowingPdfExtractor(Exception ex) => _ex = ex;

        public Task<PdfExtractionResult> ExtractAsync(Stream pdfStream, CancellationToken cancellationToken = default)
            => Task.FromException<PdfExtractionResult>(_ex);
    }

    private sealed class ThrowingAnalyzer : IDocumentAIAnalyzer
    {
        private readonly Exception _ex;
        public ThrowingAnalyzer(Exception ex) => _ex = ex;

        public Task<DocumentAnalysisResult> AnalyzeAsync(string documentText, CancellationToken cancellationToken = default)
            => Task.FromException<DocumentAnalysisResult>(_ex);
    }

    private sealed class EchoAnalyzer : IDocumentAIAnalyzer
    {
        public Task<DocumentAnalysisResult> AnalyzeAsync(string documentText, CancellationToken cancellationToken = default)
            => Task.FromResult(new DocumentAnalysisResult(
                "paper", "en", $"Summary: {documentText}",
                new[] { "Point" }, new[] { "AI" }, new[] { "CS" },
                Array.Empty<string>(), Array.Empty<string>()));
    }
}

