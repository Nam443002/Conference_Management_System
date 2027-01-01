using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.InfrastructureBase.FileStorage;

namespace ConferenceAI.Infrastructure.Tests;

public sealed class LocalFileStorageServiceTests : IDisposable
{
    private readonly string _rootPath = Path.Combine(
        Path.GetTempPath(),
        "conference-ai-storage-tests",
        Guid.NewGuid().ToString("N"));

    [Fact]
    public async Task SavePdfAsync_StoresPdfAndEnforcesOwnerIsolation()
    {
        var ownerId = Guid.NewGuid();
        var service = new LocalFileStorageService(
            _rootPath,
            1024);
        var content = "%PDF-1.7\nlocal test"u8.ToArray();

        var stored = await service.SavePdfAsync(
            new UploadedFileDto(
                "../meeting.pdf",
                "application/pdf",
                content.Length,
                new MemoryStream(content)),
            ownerId);

        Assert.Equal("meeting.pdf", stored.OriginalFileName);
        Assert.NotNull(await service.GetAsync(
            stored.Id,
            ownerId));
        Assert.Null(await service.GetAsync(
            stored.Id,
            Guid.NewGuid()));

        await using (var stream = await service.OpenReadAsync(
            stored.Id,
            ownerId))
        {
            using var output = new MemoryStream();
            await stream.CopyToAsync(output);
            Assert.Equal(content, output.ToArray());
        }

        await service.DeleteAsync(
            stored.Id,
            ownerId);
        Assert.Null(await service.GetAsync(
            stored.Id,
            ownerId));
    }

    [Fact]
    public async Task SavePdfAsync_RejectsSpoofedPdf()
    {
        var service = new LocalFileStorageService(
            _rootPath,
            1024);
        var content = "not a pdf"u8.ToArray();

        var exception = await Assert.ThrowsAsync<UserFriendlyException>(
            () => service.SavePdfAsync(
                new UploadedFileDto(
                    "meeting.pdf",
                    "application/pdf",
                    content.Length,
                    new MemoryStream(content)),
                Guid.NewGuid()));

        Assert.Equal(
            "PDF_SIGNATURE_INVALID",
            exception.ErrorCode);
    }

    [Fact]
    public async Task SavePdfAsync_RejectsRemovedAudioFormat()
    {
        var service = new LocalFileStorageService(
            _rootPath,
            1024);

        var exception = await Assert.ThrowsAsync<UserFriendlyException>(
            () => service.SavePdfAsync(
                new UploadedFileDto(
                    "meeting.mp3",
                    "audio/mpeg",
                    8,
                    new MemoryStream("ID3audio"u8.ToArray())),
                Guid.NewGuid()));

        Assert.Equal(
            "PDF_FILE_REQUIRED",
            exception.ErrorCode);
    }

    [Fact]
    public async Task SavePdfAsync_AllowsLeadingBytesBeforeSignatureWithin1024Bytes()
    {
        var ownerId = Guid.NewGuid();
        var service = new LocalFileStorageService(_rootPath, 2048);
        var content = new byte[128];
        Array.Fill(content, (byte)' ');
        "%PDF-1.7\nleading-whitespace"u8.CopyTo(content.AsSpan(32));

        var stored = await service.SavePdfAsync(
            new UploadedFileDto("padded.pdf", "application/pdf", content.Length, new MemoryStream(content)),
            ownerId);

        Assert.NotNull(await service.GetAsync(stored.Id, ownerId));
    }

    [Fact]
    public async Task SavePdfAsync_RejectsSignatureAfter1024Bytes()
    {
        var service = new LocalFileStorageService(_rootPath, 2048);
        var content = new byte[1100];
        Array.Fill(content, (byte)' ');
        "%PDF-1.7\ntoo-late"u8.CopyTo(content.AsSpan(1030));

        var ex = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            service.SavePdfAsync(
                new UploadedFileDto("late.pdf", "application/pdf", content.Length, new MemoryStream(content)),
                Guid.NewGuid()));

        Assert.Equal("PDF_SIGNATURE_INVALID", ex.ErrorCode);
    }

    [Fact]
    public async Task DeleteAsync_WhileReadStreamIsOpen_SucceedsAndHidesDocument()
    {
        var ownerId = Guid.NewGuid();
        var service = new LocalFileStorageService(
            _rootPath,
            1024);
        var content = "%PDF-1.7\nconcurrent read"u8.ToArray();

        var stored = await service.SavePdfAsync(
            new UploadedFileDto(
                "concurrent.pdf",
                "application/pdf",
                content.Length,
                new MemoryStream(content)),
            ownerId);

        await using var readStream = await service.OpenReadAsync(
            stored.Id,
            ownerId);

        await service.DeleteAsync(
            stored.Id,
            ownerId);

        Assert.Null(await service.GetAsync(
            stored.Id,
            ownerId));
    }

    public void Dispose()
    {
        if (Directory.Exists(_rootPath))
        {
            Directory.Delete(
                _rootPath,
                recursive: true);
        }
    }
}
