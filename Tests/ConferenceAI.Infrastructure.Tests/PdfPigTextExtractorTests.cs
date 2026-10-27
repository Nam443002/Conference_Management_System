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
}
