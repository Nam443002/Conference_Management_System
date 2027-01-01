using ConferenceAI.Core.Application.AIProcessing.Models;

namespace ConferenceAI.Core.Application.AIProcessing.Interfaces;

public interface IPdfOcrService
{
    Task<IReadOnlyList<PdfPageText>> ExtractPagesAsync(
        Stream pdfStream,
        IReadOnlyCollection<int> pageNumbers,
        CancellationToken cancellationToken = default);
}
