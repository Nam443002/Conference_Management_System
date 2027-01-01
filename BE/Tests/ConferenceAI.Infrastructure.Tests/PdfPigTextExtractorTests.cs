using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.Core.Infrastructure.PdfProcessing;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Core;
using UglyToad.PdfPig.Fonts.Standard14Fonts;
using UglyToad.PdfPig.Writer;

namespace ConferenceAI.Infrastructure.Tests;

public sealed class PdfPigTextExtractorTests
{
    [Fact]
    public async Task ExtractAsync_ReturnsTextAndPageNumbers()
    {
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(
            Standard14Font.Helvetica);
        var firstPage = builder.AddPage(
            PageSize.A4);
        firstPage.AddText(
            "Conference agenda",
            12,
            new PdfPoint(50, 750),
            font);
        var secondPage = builder.AddPage(
            PageSize.A4);
        secondPage.AddText(
            "Approved decision",
            12,
            new PdfPoint(50, 750),
            font);

        await using var stream = new MemoryStream(
            builder.Build());

        var result = await new PdfPigTextExtractor()
            .ExtractAsync(stream);

        Assert.Equal(2, result.PageCount);
        Assert.Equal(
            new[] { 1, 2 },
            result.Pages.Select(page => page.PageNumber));
        Assert.Contains(
            "Conference agenda",
            result.FullText);
        Assert.Contains(
            "Approved decision",
            result.FullText);
    }

    [Fact]
    public async Task ExtractAsync_ExceedingMaxPages_ThrowsUserFriendlyException()
    {
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(Standard14Font.Helvetica);

        for (var i = 0; i < 3; i++)
        {
            var page = builder.AddPage(PageSize.A4);
            page.AddText($"Page {i + 1}", 12, new PdfPoint(50, 750), font);
        }

        await using var stream = new MemoryStream(builder.Build());
        var extractor = new PdfPigTextExtractor(maxPages: 2);

        var exception = await Assert.ThrowsAsync<UserFriendlyException>(
            () => extractor.ExtractAsync(stream));

        Assert.Equal("PDF_TOO_MANY_PAGES", exception.ErrorCode);
        Assert.Equal(422, exception.StatusCode);
    }

    [Fact]
    public async Task ExtractAsync_EmptyPagePdf_ThrowsPdfTextEmpty()
    {
        var builder = new PdfDocumentBuilder();
        builder.AddPage(PageSize.A4);

        await using var stream = new MemoryStream(builder.Build());
        var extractor = new PdfPigTextExtractor();

        var exception = await Assert.ThrowsAsync<UserFriendlyException>(
            () => extractor.ExtractAsync(stream));

        Assert.Equal("PDF_TEXT_EMPTY", exception.ErrorCode);
        Assert.Equal(422, exception.StatusCode);
    }

    [Fact]
    public async Task ExtractAsync_CorruptedStream_ThrowsPdfParseFailed()
    {
        await using var stream = new MemoryStream(
            "not a valid pdf stream"u8.ToArray());
        var extractor = new PdfPigTextExtractor();

        var exception = await Assert.ThrowsAsync<UserFriendlyException>(
            () => extractor.ExtractAsync(stream));

        Assert.Equal("PDF_PARSE_FAILED", exception.ErrorCode);
        Assert.Equal(422, exception.StatusCode);
    }

    [Fact]
    public async Task ExtractAsync_TwoColumnLayout_ReadsLeftColumnBeforeRightColumn()
    {
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(Standard14Font.Helvetica);
        var page = builder.AddPage(PageSize.A4);

        page.AddText("Left column first", 11, new PdfPoint(50, 750), font);
        page.AddText("Left column second", 11, new PdfPoint(50, 732), font);
        page.AddText("Right column first", 11, new PdfPoint(340, 750), font);
        page.AddText("Right column second", 11, new PdfPoint(340, 732), font);

        await using var stream = new MemoryStream(builder.Build());
        var result = await new PdfPigTextExtractor().ExtractAsync(stream);

        var leftIndex = result.FullText.IndexOf("Left column second", StringComparison.Ordinal);
        var rightIndex = result.FullText.IndexOf("Right column first", StringComparison.Ordinal);

        Assert.True(leftIndex >= 0);
        Assert.True(rightIndex > leftIndex);
    }

    [Fact]
    public async Task ExtractAsync_ScannedPageWithImageAndShortPageNumber_UsesOcrFallback()
    {
        // Minimal valid 1x1 white PNG
        var pngBytes = Convert.FromBase64String(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==");
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(Standard14Font.Helvetica);
        var page = builder.AddPage(PageSize.A4);
        page.AddText("1", 10, new PdfPoint(300, 20), font);
        page.AddPng(pngBytes, new PdfRectangle(50, 100, 500, 750));
        await using var stream = new MemoryStream(builder.Build());

        var ocr = new FakePdfOcrService(_ => [new PdfPageText(1, "Đây là nội dung đầy đủ được trích xuất bằng OCR từ ảnh scan.")]);
        var extractor = new PdfPigTextExtractor(
            PdfPigTextExtractor.DefaultMaxPages,
            ocr,
            Options.Create(new PdfOcrOptions { Enabled = true }));

        var result = await extractor.ExtractAsync(stream);

        Assert.Equal(new[] { 1 }, ocr.RequestedPages);
        Assert.Contains("trích xuất bằng OCR", result.FullText);
    }

    [Fact]
    public async Task ExtractAsync_ScannedPdf_UsesOcrFallback()
    {
        var builder = new PdfDocumentBuilder();
        builder.AddPage(PageSize.A4); // Trang trống mô phỏng PDF scan chưa có text layer
        await using var stream = new MemoryStream(builder.Build());

        var ocr = new FakePdfOcrService(_ => [new PdfPageText(1, "Nội dung OCR trang 1")]);
        var extractor = new PdfPigTextExtractor(
            PdfPigTextExtractor.DefaultMaxPages,
            ocr,
            Options.Create(new PdfOcrOptions { Enabled = true }));

        var result = await extractor.ExtractAsync(stream);

        Assert.Equal(new[] { 1 }, ocr.RequestedPages);
        Assert.Equal(1, result.PageCount);
        Assert.Contains("Nội dung OCR trang 1", result.FullText);
    }

    [Fact]
    public async Task ExtractAsync_MixedPdf_CallsOcrOnlyForEmptyPagesAndMergesInOrder()
    {
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(Standard14Font.Helvetica);
        var page1 = builder.AddPage(PageSize.A4);
        page1.AddText("Digital page one", 12, new PdfPoint(50, 750), font);
        builder.AddPage(PageSize.A4); // Trang 2 không có text layer
        await using var stream = new MemoryStream(builder.Build());

        var ocr = new FakePdfOcrService(_ => [new PdfPageText(2, "OCR page two")]);
        var extractor = new PdfPigTextExtractor(
            PdfPigTextExtractor.DefaultMaxPages,
            ocr,
            Options.Create(new PdfOcrOptions { Enabled = true }));

        var result = await extractor.ExtractAsync(stream);

        Assert.Equal(new[] { 2 }, ocr.RequestedPages);
        Assert.Equal(new[] { 1, 2 }, result.Pages.Select(p => p.PageNumber));
        Assert.Contains("Digital page one", result.Pages[0].Text);
        Assert.Contains("OCR page two", result.Pages[1].Text);
    }

    [Fact]
    public async Task ExtractAsync_MixedPdfWhenOcrUnavailable_KeepsTextPages()
    {
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(Standard14Font.Helvetica);
        var page1 = builder.AddPage(PageSize.A4);
        page1.AddText("Digital page one", 12, new PdfPoint(50, 750), font);
        builder.AddPage(PageSize.A4);
        await using var stream = new MemoryStream(builder.Build());

        var ocr = new FakePdfOcrService(_ =>
            throw new UserFriendlyException("OCR unavailable", "OCR_UNAVAILABLE", 503));
        var extractor = new PdfPigTextExtractor(
            PdfPigTextExtractor.DefaultMaxPages,
            ocr,
            Options.Create(new PdfOcrOptions { Enabled = true }));

        var result = await extractor.ExtractAsync(stream);

        Assert.Single(result.Pages);
        Assert.Equal(1, result.Pages[0].PageNumber);
    }

    [Fact]
    public async Task ExtractAsync_ScannedPdfWhenOcrUnavailable_ThrowsOcrUnavailable()
    {
        var builder = new PdfDocumentBuilder();
        builder.AddPage(PageSize.A4);
        await using var stream = new MemoryStream(builder.Build());

        var ocr = new FakePdfOcrService(_ =>
            throw new UserFriendlyException("OCR unavailable", "OCR_UNAVAILABLE", 503));
        var extractor = new PdfPigTextExtractor(
            PdfPigTextExtractor.DefaultMaxPages,
            ocr,
            Options.Create(new PdfOcrOptions { Enabled = true }));

        var exception = await Assert.ThrowsAsync<UserFriendlyException>(
            () => extractor.ExtractAsync(stream));

        Assert.Equal("OCR_UNAVAILABLE", exception.ErrorCode);
        Assert.Equal(503, exception.StatusCode);
    }

    [Fact]
    public async Task TesseractPdfOcrService_MissingBinary_ThrowsOcrUnavailable()
    {
        var service = new TesseractPdfOcrService(
            Options.Create(new PdfOcrOptions
            {
                PdfToPpmPath = "nonexistent-pdftoppm-binary-xyz",
                TesseractPath = "nonexistent-tesseract-binary-xyz"
            }),
            NullLogger<TesseractPdfOcrService>.Instance);

        await using var stream = new MemoryStream("%PDF-1.7\n"u8.ToArray());

        var exception = await Assert.ThrowsAsync<UserFriendlyException>(
            () => service.ExtractPagesAsync(stream, [1]));

        Assert.Equal("OCR_UNAVAILABLE", exception.ErrorCode);
        Assert.Equal(503, exception.StatusCode);
    }

    private sealed class FakePdfOcrService(
        Func<IReadOnlyCollection<int>, IReadOnlyList<PdfPageText>> handler) : IPdfOcrService
    {
        public List<int> RequestedPages { get; } = [];

        public Task<IReadOnlyList<PdfPageText>> ExtractPagesAsync(
            Stream pdfStream,
            IReadOnlyCollection<int> pageNumbers,
            CancellationToken cancellationToken = default)
        {
            RequestedPages.AddRange(pageNumbers);
            return Task.FromResult(handler(pageNumbers));
        }
    }
}
