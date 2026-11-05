using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace ConferenceAI.Core.Infrastructure.PdfProcessing;

public sealed class PdfPigTextExtractor : IPdfTextExtractor
{
    public Task<PdfExtractionResult> ExtractAsync(
        Stream pdfStream,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(pdfStream);

        try
        {
            using var document = PdfDocument.Open(pdfStream);
            var pages = new List<PdfPageText>();

            foreach (var page in document.GetPages())
            {
                cancellationToken.ThrowIfCancellationRequested();
                var text = ContentOrderTextExtractor
                    .GetText(page)
                    .Trim();

                if (!string.IsNullOrWhiteSpace(text))
                {
                    pages.Add(new PdfPageText(
                        page.Number,
                        text));
                }
            }

            if (pages.Count == 0)
            {
                throw new UserFriendlyException(
                    "PDF không chứa văn bản có thể trích xuất. PDF scan cần OCR trước khi phân tích.",
                    "PDF_TEXT_EMPTY",
                    422);
            }

            return Task.FromResult(new PdfExtractionResult(
                document.NumberOfPages,
                pages.Sum(page => page.Text.Length),
                pages));
        }
        catch (UserFriendlyException)
        {
            throw;
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception exception)
        {
            throw new UserFriendlyException(
                $"Không thể đọc file PDF: {exception.Message}",
                "PDF_PARSE_FAILED",
                422);
        }
    }
}
