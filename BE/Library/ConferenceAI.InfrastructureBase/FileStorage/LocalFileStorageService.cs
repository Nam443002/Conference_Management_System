using ConferenceAI.ApplicationBase.Exceptions;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ConferenceAI.InfrastructureBase.FileStorage;

public sealed partial class LocalFileStorageService : IFileStorageService
{
    private const string PdfContentType = "application/pdf";
    private readonly string _rootPath;
    private readonly long _maxPdfBytes;

    public LocalFileStorageService(
        string rootPath,
        long maxPdfBytes)
    {
        if (string.IsNullOrWhiteSpace(rootPath))
        {
            throw new ArgumentException(
                "Thư mục lưu file không được để trống.",
                nameof(rootPath));
        }

        if (maxPdfBytes <= 0)
        {
            throw new ArgumentOutOfRangeException(
                nameof(maxPdfBytes));
        }

        _rootPath = Path.GetFullPath(rootPath);
        _maxPdfBytes = maxPdfBytes;
        Directory.CreateDirectory(_rootPath);
    }

    public async Task<StoredFileDto> SavePdfAsync(
        UploadedFileDto file,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(file);

        if (ownerId == Guid.Empty)
        {
            throw new UserFriendlyException(
                "Không xác định được người sở hữu tài liệu.",
                "DOCUMENT_OWNER_REQUIRED",
                401);
        }

        var safeOriginalName = Path.GetFileName(file.OriginalFileName);
        if (string.IsNullOrWhiteSpace(safeOriginalName) ||
            !string.Equals(
                Path.GetExtension(safeOriginalName),
                ".pdf",
                StringComparison.OrdinalIgnoreCase))
        {
            throw new UserFriendlyException(
                "Chỉ chấp nhận file PDF.",
                "PDF_FILE_REQUIRED");
        }

        if (file.Length <= 0 || file.Length > _maxPdfBytes)
        {
            throw new UserFriendlyException(
                $"File PDF phải có dung lượng từ 1 byte đến {_maxPdfBytes} byte.",
                "PDF_SIZE_INVALID");
        }

        var id = Guid.NewGuid().ToString("N");
        var finalPath = GetPdfPath(id);
        var temporaryPath = finalPath + ".tmp";
        var metadataPath = GetMetadataPath(id);

        try
        {
            await using (var output = new FileStream(
                temporaryPath,
                FileMode.CreateNew,
                FileAccess.Write,
                FileShare.None,
                bufferSize: 81920,
                FileOptions.Asynchronous | FileOptions.SequentialScan))
            {
                var copied = await CopyWithLimitAsync(
                    file.Content,
                    output,
                    _maxPdfBytes,
                    cancellationToken);

                if (copied != file.Length)
                {
                    throw new UserFriendlyException(
                        "Dung lượng file thực tế không khớp thông tin upload.",
                        "PDF_SIZE_MISMATCH");
                }
            }

            await EnsurePdfSignatureAsync(
                temporaryPath,
                cancellationToken);

            var stored = new StoredFileDto(
                id,
                safeOriginalName,
                PdfContentType,
                file.Length,
                ownerId,
                DateTime.UtcNow);

            File.Move(temporaryPath, finalPath);
            await WriteMetadataAsync(
                metadataPath,
                stored,
                cancellationToken);

            return stored;
        }
        catch
        {
            TryDelete(temporaryPath);
            TryDelete(finalPath);
            TryDelete(metadataPath);
            throw;
        }
    }

    public async Task<StoredFileDto?> GetAsync(
        string fileId,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        var metadata = await GetByIdAsync(fileId, cancellationToken);
        return metadata?.OwnerId == ownerId
            ? metadata
            : null;
    }

    public async Task<StoredFileDto?> GetByIdAsync(
        string fileId,
        CancellationToken cancellationToken = default)
    {
        ValidateFileId(fileId);
        var metadataPath = GetMetadataPath(fileId);

        try
        {
            await using var input = OpenSharedReadStream(
                metadataPath,
                bufferSize: 4096);

            StoredFileDto? metadata;
            try
            {
                metadata = await JsonSerializer.DeserializeAsync<StoredFileDto>(
                    input,
                    cancellationToken: cancellationToken);
            }
            catch (JsonException)
            {
                return null;
            }

            return metadata is not null && File.Exists(GetPdfPath(fileId))
                ? metadata
                : null;
        }
        catch (FileNotFoundException)
        {
            return null;
        }
        catch (DirectoryNotFoundException)
        {
            return null;
        }
    }

    public async Task<Stream> OpenReadAsync(
        string fileId,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        var metadata = await GetAsync(
            fileId,
            ownerId,
            cancellationToken);

        if (metadata is null)
        {
            throw new KeyNotFoundException(
                "Không tìm thấy tài liệu PDF.");
        }

        try
        {
            return OpenSharedReadStream(
                GetPdfPath(fileId),
                bufferSize: 81920);
        }
        catch (FileNotFoundException)
        {
            throw new KeyNotFoundException(
                "Không tìm thấy tài liệu PDF.");
        }
        catch (DirectoryNotFoundException)
        {
            throw new KeyNotFoundException(
                "Không tìm thấy tài liệu PDF.");
        }
    }

    public async Task DeleteAsync(
        string fileId,
        Guid ownerId,
        CancellationToken cancellationToken = default)
    {
        var metadata = await GetAsync(
            fileId,
            ownerId,
            cancellationToken);

        if (metadata is null)
        {
            throw new KeyNotFoundException(
                "Không tìm thấy tài liệu PDF.");
        }

        TryDelete(GetMetadataPath(fileId));
        TryDelete(GetPdfPath(fileId));
    }

    private static async Task<long> CopyWithLimitAsync(
        Stream input,
        Stream output,
        long limit,
        CancellationToken cancellationToken)
    {
        var buffer = new byte[81920];
        long total = 0;
        while (true)
        {
            var read = await input.ReadAsync(
                buffer,
                cancellationToken);
            if (read == 0)
            {
                break;
            }

            total += read;
            if (total > limit)
            {
                throw new UserFriendlyException(
                    "File PDF vượt quá giới hạn dung lượng.",
                    "PDF_TOO_LARGE",
                    413);
            }

            await output.WriteAsync(
                buffer.AsMemory(0, read),
                cancellationToken);
        }

        return total;
    }

    private static async Task EnsurePdfSignatureAsync(
        string path,
        CancellationToken cancellationToken)
    {
        // Chuẩn PDF cho phép một số byte dẫn đầu trước chữ ký %PDF- trong 1024 byte đầu tiên.
        var buffer = new byte[1024];
        await using var input = OpenSharedReadStream(
            path,
            bufferSize: buffer.Length);

        var totalRead = 0;
        while (totalRead < buffer.Length)
        {
            var read = await input.ReadAsync(
                buffer.AsMemory(totalRead),
                cancellationToken);
            if (read == 0)
            {
                break;
            }

            totalRead += read;
        }

        if (totalRead < 5 ||
            buffer.AsSpan(0, totalRead).IndexOf("%PDF-"u8) < 0)
        {
            throw new UserFriendlyException(
                "Nội dung file không phải PDF hợp lệ.",
                "PDF_SIGNATURE_INVALID");
        }
    }

    private static FileStream OpenSharedReadStream(
        string path,
        int bufferSize) =>
        new(
            path,
            FileMode.Open,
            FileAccess.Read,
            FileShare.Read | FileShare.Delete,
            bufferSize: bufferSize,
            FileOptions.Asynchronous | FileOptions.SequentialScan);

    private static async Task WriteMetadataAsync(
        string metadataPath,
        StoredFileDto metadata,
        CancellationToken cancellationToken)
    {
        var temporaryPath = metadataPath + ".tmp";
        await using (var output = new FileStream(
            temporaryPath,
            FileMode.CreateNew,
            FileAccess.Write,
            FileShare.None,
            bufferSize: 4096,
            FileOptions.Asynchronous))
        {
            await JsonSerializer.SerializeAsync(
                output,
                metadata,
                cancellationToken: cancellationToken);
        }

        File.Move(temporaryPath, metadataPath);
    }

    private string GetPdfPath(string fileId) =>
        Path.Combine(_rootPath, fileId + ".pdf");

    private string GetMetadataPath(string fileId) =>
        Path.Combine(_rootPath, fileId + ".json");

    private static void ValidateFileId(string fileId)
    {
        if (string.IsNullOrWhiteSpace(fileId) ||
            !FileIdPattern().IsMatch(fileId))
        {
            throw new UserFriendlyException(
                "Mã tài liệu không hợp lệ.",
                "DOCUMENT_ID_INVALID");
        }
    }

    private static void TryDelete(string path)
    {
        if (File.Exists(path))
        {
            File.Delete(path);
        }
    }

    [GeneratedRegex("^[a-f0-9]{32}$", RegexOptions.CultureInvariant)]
    private static partial Regex FileIdPattern();
}
