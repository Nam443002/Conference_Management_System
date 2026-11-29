using ConferenceAI.Core.Infrastructure.PdfProcessing;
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

        var exception = await Assert.ThrowsAsync<
            ConferenceAI.ApplicationBase.Exceptions.UserFriendlyException>(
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

        var exception = await Assert.ThrowsAsync<
            ConferenceAI.ApplicationBase.Exceptions.UserFriendlyException>(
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

        var exception = await Assert.ThrowsAsync<
            ConferenceAI.ApplicationBase.Exceptions.UserFriendlyException>(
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
}
