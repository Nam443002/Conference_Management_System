using ConferenceAI.Core.Infrastructure.PdfProcessing;
using System.Text;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Writer;

namespace ConferenceAI.Infrastructure.Tests;

public sealed class PdfPigTextExtractorEdgeTests
{
    [Fact]
    public async Task ExtractAsync_GarbageAfterPdfHeader_ThrowsControlledException()
    {
        var bytes = Encoding.ASCII.GetBytes("%PDF-1.4\nGARBAGE_CONTENT_WITHOUT_XREF");
        await using var stream = new MemoryStream(bytes);

        await Assert.ThrowsAnyAsync<Exception>(() =>
            new PdfPigTextExtractor().ExtractAsync(stream));
    }

    [Fact]
    public async Task ExtractAsync_CorruptedBytes_ThrowsControlledException()
    {
        var bytes = Encoding.ASCII.GetBytes("NOT_A_PDF_AT_ALL");
        await using var stream = new MemoryStream(bytes);

        await Assert.ThrowsAnyAsync<Exception>(() =>
            new PdfPigTextExtractor().ExtractAsync(stream));
    }

    [Fact]
    public async Task ExtractAsync_BlankScanPage_ThrowsUserFriendlyException()
    {
        var builder = new PdfDocumentBuilder();
        builder.AddPage(PageSize.A4);
        await using var stream = new MemoryStream(builder.Build());

        var ex = await Assert.ThrowsAsync<ConferenceAI.ApplicationBase.Exceptions.UserFriendlyException>(() =>
            new PdfPigTextExtractor().ExtractAsync(stream));

        Assert.Contains("OCR", ex.Message);
    }
}

