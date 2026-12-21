using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Infrastructure.PdfProcessing;
using System.Security.Cryptography;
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
    public async Task ExtractAsync_RealRc4EncryptedPdf_ThrowsPdfEncryptedUserFriendlyException()
    {
        var encryptedBytes = BuildRealEncryptedPdfBytes(userPassword: "secret-user-pass", ownerPassword: "secret-owner-pass");
        await using var stream = new MemoryStream(encryptedBytes);

        var ex = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            new PdfPigTextExtractor().ExtractAsync(stream));

        Assert.Equal("PDF_ENCRYPTED", ex.ErrorCode);
        Assert.Equal(422, ex.StatusCode);
        Assert.Contains("mã hóa", ex.Message);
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

    /// <summary>
    /// Creates a real ISO 32000-1 Standard Security Handler (V=1, R=2, 40-bit RC4) encrypted PDF 1.4
    /// with valid xref table, /Encrypt dictionary (/O, /U, /P), /ID, and RC4-encrypted content stream.
    /// </summary>
    private static byte[] BuildRealEncryptedPdfBytes(string userPassword, string ownerPassword)
    {
        byte[] padding =
        [
            0x28, 0xBF, 0x4E, 0x5E, 0x4E, 0x75, 0x8A, 0x41,
            0x64, 0x00, 0x4E, 0x56, 0xFF, 0xFA, 0x01, 0x08,
            0x2E, 0x2E, 0x00, 0xB6, 0xD0, 0x68, 0x3E, 0x80,
            0x2F, 0x0C, 0xA9, 0xFE, 0x64, 0x53, 0x69, 0x7A
        ];

        byte[] PadPassword(string pwd)
        {
            var raw = Encoding.Latin1.GetBytes(pwd);
            var padded = new byte[32];
            var take = Math.Min(raw.Length, 32);
            Array.Copy(raw, 0, padded, 0, take);
            Array.Copy(padding, 0, padded, take, 32 - take);
            return padded;
        }

        byte[] Rc4(byte[] key, byte[] data)
        {
            var s = new byte[256];
            for (var i = 0; i < 256; i++) s[i] = (byte)i;
            var j = 0;
            for (var i = 0; i < 256; i++)
            {
                j = (j + s[i] + key[i % key.Length]) & 0xFF;
                (s[i], s[j]) = (s[j], s[i]);
            }

            var output = new byte[data.Length];
            var a = 0;
            j = 0;
            for (var k = 0; k < data.Length; k++)
            {
                a = (a + 1) & 0xFF;
                j = (j + s[a]) & 0xFF;
                (s[a], s[j]) = (s[j], s[a]);
                output[k] = (byte)(data[k] ^ s[(s[a] + s[j]) & 0xFF]);
            }
            return output;
        }

        var fileId = Encoding.ASCII.GetBytes("0123456789ABCDEF");
        const int permissions = -4; // All standard flags allowed except reserved bits

        var ownerHash = MD5.HashData(PadPassword(ownerPassword)).AsSpan(0, 5).ToArray();
        var oValue = Rc4(ownerHash, PadPassword(userPassword));

        var keyInput = new List<byte>();
        keyInput.AddRange(PadPassword(userPassword));
        keyInput.AddRange(oValue);
        keyInput.AddRange(BitConverter.GetBytes(permissions));
        keyInput.AddRange(fileId);
        var fileKey = MD5.HashData(keyInput.ToArray()).AsSpan(0, 5).ToArray();
        var uValue = Rc4(fileKey, padding);

        byte[] EncryptObject(int objNum, byte[] plain)
        {
            var objKeyInput = new byte[fileKey.Length + 5];
            Array.Copy(fileKey, 0, objKeyInput, 0, fileKey.Length);
            objKeyInput[fileKey.Length] = (byte)(objNum & 0xFF);
            objKeyInput[fileKey.Length + 1] = (byte)((objNum >> 8) & 0xFF);
            objKeyInput[fileKey.Length + 2] = (byte)((objNum >> 16) & 0xFF);
            // generation number 0, 0
            var objKey = MD5.HashData(objKeyInput).AsSpan(0, Math.Min(fileKey.Length + 5, 16)).ToArray();
            return Rc4(objKey, plain);
        }

        var plainStream = Encoding.ASCII.GetBytes("BT /F1 12 Tf 50 750 Td (Secret Content) Tj ET");
        var encryptedStream = EncryptObject(5, plainStream);

        static string ToHex(byte[] bytes) => Convert.ToHexString(bytes);

        using var ms = new MemoryStream();
        var offsets = new List<long> { 0 };
        void WriteAscii(string text) => ms.Write(Encoding.ASCII.GetBytes(text));

        WriteAscii("%PDF-1.4\n");

        offsets.Add(ms.Position);
        WriteAscii("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

        offsets.Add(ms.Position);
        WriteAscii("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

        offsets.Add(ms.Position);
        WriteAscii("3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 5 0 R /Resources << /Font << /F1 4 0 R >> >> >>\nendobj\n");

        offsets.Add(ms.Position);
        WriteAscii("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");

        offsets.Add(ms.Position);
        WriteAscii($"5 0 obj\n<< /Length {encryptedStream.Length} >>\nstream\n");
        ms.Write(encryptedStream);
        WriteAscii("\nendstream\nendobj\n");

        offsets.Add(ms.Position);
        WriteAscii($"6 0 obj\n<< /Filter /Standard /V 1 /R 2 /Length 40 /P {permissions} /O <{ToHex(oValue)}> /U <{ToHex(uValue)}> >>\nendobj\n");

        var xrefOffset = ms.Position;
        WriteAscii($"xref\n0 {offsets.Count}\n");
        WriteAscii("0000000000 65535 f \n");
        for (var i = 1; i < offsets.Count; i++)
        {
            WriteAscii($"{offsets[i]:D10} 00000 n \n");
        }

        WriteAscii($"trailer\n<< /Size {offsets.Count} /Root 1 0 R /Encrypt 6 0 R /ID [<{ToHex(fileId)}> <{ToHex(fileId)}>] >>\n");
        WriteAscii($"startxref\n{xrefOffset}\n%%EOF\n");

        return ms.ToArray();
    }
}

