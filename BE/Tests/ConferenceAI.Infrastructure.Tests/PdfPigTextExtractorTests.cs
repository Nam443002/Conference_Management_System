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
}
