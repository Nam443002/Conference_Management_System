using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Domain.Documents;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Text.RegularExpressions;

namespace ConferenceAI.Core.Infrastructure.FileStorage;

public sealed partial class DatabaseFileStorageService : IFileStorageService
{
    private readonly LocalFileStorageService _innerStorage;
    private readonly IServiceScopeFactory _scopeFactory;

    public DatabaseFileStorageService(
        LocalFileStorageService innerStorage,
        IServiceScopeFactory scopeFactory)
    {
        _innerStorage = innerStorage;
        _scopeFactory = scopeFactory;
    }

    public async Task<StoredFileDto> SavePdfAsync(
        UploadedFileDto file,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        var stored = await _innerStorage.SavePdfAsync(
            file,
            ownerId,
            cancellationToken);

        try
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

            db.StoredDocuments.Add(new StoredDocument(
                stored.Id,
                stored.OriginalFileName,
                stored.ContentType,
                stored.Length,
                stored.OwnerId,
                stored.CreatedAtUtc));

            await db.SaveChangesAsync(cancellationToken);
            return stored;
        }
        catch
        {
            // Dọn file trên đĩa nếu lưu metadata thất bại để tránh file mồ côi.
            try
            {
                await _innerStorage.DeleteAsync(
                    stored.Id,
                    ownerId,
                    CancellationToken.None);
            }
            catch
            {
                // Giữ nguyên lỗi DB gốc.
            }

            throw;
        }
    }

    public async Task<StoredFileDto?> GetAsync(
        string fileId,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        ValidateFileId(fileId);

        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var document = await db.StoredDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.FileId == fileId && x.OwnerId == ownerId,
                cancellationToken);

        if (document is null)
        {
            return null;
        }

        var diskMeta = await _innerStorage.GetAsync(
            fileId,
            document.OwnerId,
            cancellationToken);

        return diskMeta is null ? null : ToDto(document);
    }

    public async Task<StoredFileDto?> GetByIdAsync(
        string fileId,
        CancellationToken cancellationToken = default)
    {
        ValidateFileId(fileId);

        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var document = await db.StoredDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.FileId == fileId,
                cancellationToken);

        if (document is null)
        {
            return null;
        }

        var diskMeta = await _innerStorage.GetByIdAsync(
            fileId,
            cancellationToken);

        return diskMeta is null ? null : ToDto(document);
    }

    public async Task<Stream> OpenReadAsync(
        string fileId,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        var document = await GetAsync(
            fileId,
            ownerId,
            cancellationToken)
            ?? throw new KeyNotFoundException("Không tìm thấy tài liệu PDF.");

        return await _innerStorage.OpenReadAsync(
            fileId,
            document.OwnerId,
            cancellationToken);
    }

    public async Task DeleteAsync(
        string fileId,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        ValidateFileId(fileId);

        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var document = await db.StoredDocuments
            .FirstOrDefaultAsync(
                x => x.FileId == fileId && x.OwnerId == ownerId,
                cancellationToken);

        if (document is null)
        {
            throw new KeyNotFoundException("Không tìm thấy tài liệu PDF.");
        }

        var hasActiveJob = await db.AIProcessingJobs
            .AsNoTracking()
            .AnyAsync(
                x => x.DocumentId == fileId &&
                     (x.Status == AIProcessingJob.StatusQueued ||
                      x.Status == AIProcessingJob.StatusProcessing),
                cancellationToken);

        if (hasActiveJob)
        {
            throw new UserFriendlyException(
                "Không thể xóa tài liệu khi đang có tác vụ AI chờ hoặc đang xử lý.",
                "DOCUMENT_IN_USE",
                409);
        }

        try
        {
            await _innerStorage.DeleteAsync(
                fileId,
                document.OwnerId,
                cancellationToken);
        }
        catch (KeyNotFoundException)
        {
            // File vật lý đã bị xóa trước đó; tiếp tục xóa bản ghi metadata trong DB.
        }

        db.StoredDocuments.Remove(document);
        await db.SaveChangesAsync(cancellationToken);
    }

    private static StoredFileDto ToDto(StoredDocument document) =>
        new(
            document.FileId,
            document.OriginalFileName,
            document.ContentType,
            document.FileSize,
            document.OwnerId,
            document.CreatedAtUtc);

    private static void ValidateFileId(string fileId)
    {
        if (string.IsNullOrWhiteSpace(fileId) || !FileIdPattern().IsMatch(fileId))
        {
            throw new UserFriendlyException(
                "Mã tài liệu không hợp lệ.",
                "DOCUMENT_ID_INVALID");
        }
    }

    [GeneratedRegex("^[a-f0-9]{32}$", RegexOptions.CultureInvariant)]
    private static partial Regex FileIdPattern();
}
