using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.DocumentLayoutAnalysis.PageSegmenter;
using UglyToad.PdfPig.DocumentLayoutAnalysis.ReadingOrderDetector;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;
using UglyToad.PdfPig.DocumentLayoutAnalysis.WordExtractor;

namespace ConferenceAI.Core.Infrastructure.PdfProcessing;

public sealed class PdfPigTextExtractor : IPdfTextExtractor
{
    public const int DefaultMaxPages = 100;
    private const int MaxWordsForLayoutAnalysis = 10_000;

    private readonly int _maxPages;

    public PdfPigTextExtractor()
        : this(DefaultMaxPages)
    {
    }

    public PdfPigTextExtractor(int maxPages)
    {
        if (maxPages <= 0)
        {
            throw new ArgumentOutOfRangeException(
                nameof(maxPages),
                "Số trang tối đa phải lớn hơn 0.");
        }

        _maxPages = maxPages;
    }

    public Task<PdfExtractionResult> ExtractAsync(
        Stream pdfStream,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(pdfStream);
        cancellationToken.ThrowIfCancellationRequested();

        try
        {
            using var document = PdfDocument.Open(pdfStream);

            if (document.NumberOfPages > _maxPages)
            {
                throw new UserFriendlyException(
                    $"PDF có {document.NumberOfPages} trang, vượt quá giới hạn tối đa {_maxPages} trang.",
                    "PDF_TOO_MANY_PAGES",
                    422);
            }

            var pages = new List<PdfPageText>();

            foreach (var page in document.GetPages())
            {
                cancellationToken.ThrowIfCancellationRequested();

                var text = ExtractPageText(page);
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
            var isEncrypted =
                exception.GetType().Name.Contains("Encrypted", StringComparison.OrdinalIgnoreCase) ||
                exception.Message.Contains("encrypted", StringComparison.OrdinalIgnoreCase) ||
                exception.Message.Contains("password", StringComparison.OrdinalIgnoreCase);

            throw new UserFriendlyException(
                isEncrypted
                    ? "File PDF đang được mã hóa hoặc bảo vệ bằng mật khẩu. Vui lòng gỡ mật khẩu trước khi phân tích."
                    : "Không thể đọc file PDF. Tệp có thể bị hỏng hoặc không đúng định dạng PDF chuẩn.",
                isEncrypted ? "PDF_ENCRYPTED" : "PDF_PARSE_FAILED",
                422);
        }
    }

    private static string ExtractPageText(Page page)
    {
        try
        {
            var words = NearestNeighbourWordExtractor.Instance
                .GetWords(page.Letters)
                .ToList();

            if (words.Count > 0 && words.Count <= MaxWordsForLayoutAnalysis)
            {
                var blocks = DocstrumBoundingBoxes.Instance.GetBlocks(words);
                if (blocks.Count > 0)
                {
                    var orderedBlocks = UnsupervisedReadingOrderDetector.Instance.Get(blocks);
                    var layoutText = string.Join(
                        "\n\n",
                        orderedBlocks
                            .Select(block => block.Text.Trim())
                            .Where(text => !string.IsNullOrWhiteSpace(text)));

                    if (!string.IsNullOrWhiteSpace(layoutText))
                    {
                        return layoutText;
                    }
                }
            }
        }
        catch (Exception)
        {
            // Bỏ qua lỗi phân tích bố cục phức tạp và dùng trình đọc tuần tự mặc định.
        }

        return ContentOrderTextExtractor
            .GetText(page)
            .Trim();
    }
}
