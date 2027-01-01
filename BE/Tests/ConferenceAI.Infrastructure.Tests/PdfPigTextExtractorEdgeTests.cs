using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Infrastructure.PdfProcessing;
using System.Text;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Core;
using UglyToad.PdfPig.Fonts.Standard14Fonts;
using UglyToad.PdfPig.Writer;

namespace ConferenceAI.Infrastructure.Tests;

public sealed class PdfPigTextExtractorEdgeTests
{
    [Fact]
    public async Task ExtractAsync_GarbageAfterPdfHeader_ThrowsUserFriendlyException()
    {
        var bytes = Encoding.ASCII.GetBytes("%PDF-1.4\nGARBAGE_CONTENT_WITHOUT_XREF");
        await using var stream = new MemoryStream(bytes);

        var ex = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            new PdfPigTextExtractor().ExtractAsync(stream));

        Assert.False(string.IsNullOrWhiteSpace(ex.Message));
    }

    [Fact]
    public async Task ExtractAsync_CorruptedBytes_ThrowsUserFriendlyException()
    {
        var bytes = Encoding.ASCII.GetBytes("NOT_A_PDF_AT_ALL");
        await using var stream = new MemoryStream(bytes);

        var ex = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            new PdfPigTextExtractor().ExtractAsync(stream));

        Assert.False(string.IsNullOrWhiteSpace(ex.Message));
    }

    [Fact]
    public async Task ExtractAsync_EncryptedPdfMarker_ThrowsUserFriendlyException()
    {
        const string encryptedPdf =
            "%PDF-1.4\n" +
            "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n" +
            "2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n" +
            "trailer\n<< /Root 1 0 R /Encrypt 3 0 R >>\n%%EOF\n";
        await using var stream = new MemoryStream(Encoding.ASCII.GetBytes(encryptedPdf));

        var ex = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            new PdfPigTextExtractor().ExtractAsync(stream));

        Assert.False(string.IsNullOrWhiteSpace(ex.Message));
    }

    [Fact]
    public async Task ExtractAsync_MultiPagePdf_ExtractsAllPages()
    {
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(Standard14Font.Helvetica);
        for (var i = 1; i <= 5; i++)
        {
            var page = builder.AddPage(PageSize.A4);
            page.AddText($"Page {i} content", 12, new PdfPoint(50, 750), font);
        }

        await using var stream = new MemoryStream(builder.Build());
        var result = await new PdfPigTextExtractor().ExtractAsync(stream);

        Assert.Equal(5, result.PageCount);
        Assert.Equal(5, result.Pages.Count);
        Assert.Contains("Page 1 content", result.FullText);
        Assert.Contains("Page 5 content", result.FullText);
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

