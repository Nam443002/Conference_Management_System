using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.InfrastructureBase.FileStorage;
using ConferenceAI.WebAPIBase.Controllers;
using ConferenceAI.WebAPIBase.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Authorize]
[Route("api/documents")]
public sealed class DocumentsController : ApiControllerBase
{
    private readonly IFileStorageService _fileStorage;
    private readonly ICurrentUserService _currentUser;

    public DocumentsController(
        IFileStorageService fileStorage,
        ICurrentUserService currentUser)
    {
        _fileStorage = fileStorage;
        _currentUser = currentUser;
    }

    [HttpPost]
    // Chừa phần overhead của multipart; dung lượng file vẫn được kiểm tra ở storage.
    [RequestSizeLimit(27_000_000)]
    public async Task<IActionResult> Upload(
        IFormFile file,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(file);
        var ownerId = RequireOwnerId();

        await using var stream = file.OpenReadStream();
        var stored = await _fileStorage.SavePdfAsync(
            new UploadedFileDto(
                file.FileName,
                file.ContentType,
                file.Length,
                stream),
            ownerId,
            cancellationToken);

        return CreatedAtAction(
            nameof(Download),
            new
            {
                documentId = stored.Id
            },
            ApiResponse<StoredFileDto>.Ok(
                stored,
                "Đã lưu file PDF."));
    }

    [HttpGet("{documentId}")]
    public async Task<IActionResult> Download(
        string documentId,
        CancellationToken cancellationToken)
    {
        var ownerId = RequireOwnerId();
        var metadata = await _fileStorage.GetAsync(
            documentId,
            ownerId,
            cancellationToken)
            ?? throw new KeyNotFoundException(
                "Không tìm thấy tài liệu PDF.");
        var stream = await _fileStorage.OpenReadAsync(
            documentId,
            ownerId,
            cancellationToken);

        return File(
            stream,
            metadata.ContentType,
            metadata.OriginalFileName,
            enableRangeProcessing: true);
    }

    [HttpDelete("{documentId}")]
    public async Task<IActionResult> Delete(
        string documentId,
        CancellationToken cancellationToken)
    {
        await _fileStorage.DeleteAsync(
            documentId,
            RequireOwnerId(),
            cancellationToken);

        return NoContent();
    }

    private Guid RequireOwnerId() =>
        _currentUser.UserId
        ?? throw new UnauthorizedAccessException(
            "Không xác định được người dùng hiện tại.");
}
