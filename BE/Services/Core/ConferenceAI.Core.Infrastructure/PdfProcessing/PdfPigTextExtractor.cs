using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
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
    private const int MinTextCharsForImagePageBeforeOcr = 40;

    private readonly int _maxPages;
    private readonly IPdfOcrService? _ocrService;
    private readonly PdfOcrOptions _ocrOptions;
    private readonly ILogger<PdfPigTextExtractor> _logger;

    public PdfPigTextExtractor()
        : this(DefaultMaxPages)
    {
    }

    public PdfPigTextExtractor(
        int maxPages,
        IPdfOcrService? ocrService = null,
        IOptions<PdfOcrOptions>? ocrOptions = null,
        ILogger<PdfPigTextExtractor>? logger = null)
    {
        if (maxPages <= 0)
        {
            throw new ArgumentOutOfRangeException(
                nameof(maxPages),
                "Số trang tối đa phải lớn hơn 0.");
        }

        _maxPages = maxPages;
        _ocrService = ocrService;
        _ocrOptions = ocrOptions?.Value ?? new PdfOcrOptions();
        _logger = logger ?? NullLogger<PdfPigTextExtractor>.Instance;
    }

    public async Task<PdfExtractionResult> ExtractAsync(
        Stream pdfStream,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(pdfStream);
        cancellationToken.ThrowIfCancellationRequested();

        MemoryStream? bufferedStream = null;
        var workStream = pdfStream;

        try
        {
            if (!pdfStream.CanSeek)
            {
                bufferedStream = new MemoryStream();
                await pdfStream.CopyToAsync(bufferedStream, cancellationToken);
                bufferedStream.Position = 0;
                workStream = bufferedStream;
            }
            else
            {
                workStream.Position = 0;
            }

            int totalPages;
            var pagesByNumber = new Dictionary<int, string>();
            var ocrCandidatePages = new List<int>();

            using (var document = PdfDocument.Open(workStream))
            {
                if (document.NumberOfPages > _maxPages)
                {
                    throw new UserFriendlyException(
                        $"PDF có {document.NumberOfPages} trang, vượt quá giới hạn tối đa {_maxPages} trang.",
                        "PDF_TOO_MANY_PAGES",
                        422);
                }

                totalPages = document.NumberOfPages;

                foreach (var page in document.GetPages())
                {
                    cancellationToken.ThrowIfCancellationRequested();

                    var text = ExtractPageText(page);
                    if (!string.IsNullOrWhiteSpace(text))
                    {
                        pagesByNumber[page.Number] = text;
                    }

                    // Trang scan thường kèm số trang/watermark ngắn dạng text nên cần kiểm tra thêm ảnh nhúng.
                    if (string.IsNullOrWhiteSpace(text) ||
                        (text.Length < MinTextCharsForImagePageBeforeOcr && HasEmbeddedImages(page)))
                    {
                        ocrCandidatePages.Add(page.Number);
                    }
                }
            }

            if (ocrCandidatePages.Count > 0 && _ocrService is not null && _ocrOptions.Enabled)
            {
                if (ocrCandidatePages.Count > _ocrOptions.MaxPages)
                {
                    if (pagesByNumber.Count == 0)
                    {
                        throw new UserFriendlyException(
                            $"PDF scan có {ocrCandidatePages.Count} trang cần OCR, vượt giới hạn tối đa {_ocrOptions.MaxPages} trang.",
                            "PDF_OCR_TOO_MANY_PAGES",
                            422);
                    }

                    _logger.LogWarning(
                        "Skipping OCR for {EmptyPageCount} candidate pages because it exceeds PdfOcr:MaxPages ({MaxPages}).",
                        ocrCandidatePages.Count,
                        _ocrOptions.MaxPages);
                }
                else
                {
                    try
                    {
                        workStream.Position = 0;
                        var ocrPages = await _ocrService.ExtractPagesAsync(
                            workStream,
                            ocrCandidatePages,
                            cancellationToken);

                        foreach (var ocrPage in ocrPages)
                        {
                            var ocrText = ocrPage.Text?.Trim();
                            if (!string.IsNullOrWhiteSpace(ocrText) &&
                                (!pagesByNumber.TryGetValue(ocrPage.PageNumber, out var existingText) ||
                                 ocrText.Length > existingText.Length))
                            {
                                pagesByNumber[ocrPage.PageNumber] = ocrText;
                            }
                        }
                    }
                    catch (UserFriendlyException ex)
                        when (ex.ErrorCode == "OCR_UNAVAILABLE" && pagesByNumber.Count > 0)
                    {
                        _logger.LogWarning(
                            "OCR tool unavailable; keeping {PageCount} text-extracted page(s).",
                            pagesByNumber.Count);
                    }
                }
            }

            var pages = pagesByNumber
                .OrderBy(pair => pair.Key)
                .Select(pair => new PdfPageText(pair.Key, pair.Value))
                .ToList();

            if (pages.Count == 0)
            {
                throw new UserFriendlyException(
                    "PDF không chứa văn bản có thể trích xuất. PDF scan cần OCR trước khi phân tích.",
                    "PDF_TEXT_EMPTY",
                    422);
            }

            return new PdfExtractionResult(
                totalPages,
                pages.Sum(page => page.Text.Length),
                pages);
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
        finally
        {
            if (bufferedStream is not null)
            {
                await bufferedStream.DisposeAsync();
            }
        }
    }

    private static bool HasEmbeddedImages(Page page)
    {
        try
        {
            return page.GetImages().Any();
        }
        catch
        {
            return false;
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
