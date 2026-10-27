using ConferenceAI.Core.Application.AIProcessing.Models;

namespace ConferenceAI.Core.Application.AIProcessing.Interfaces;

public interface IPdfTextExtractor
{
    Task<PdfExtractionResult> ExtractAsync(
        Stream pdfStream,
        CancellationToken cancellationToken = default);
}
