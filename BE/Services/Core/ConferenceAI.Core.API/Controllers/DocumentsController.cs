using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Infrastructure.FileStorage;
using ConferenceAI.InfrastructureBase.FileStorage;
using ConferenceAI.WebAPIBase.Controllers;
using ConferenceAI.WebAPIBase.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace ConferenceAI.Core.API.Controllers;

[Authorize]
[Route("api/documents")]
public sealed class DocumentsController : ApiControllerBase
{
    private readonly IFileStorageService _fileStorage;
    private readonly ICurrentUserService _currentUser;
    private readonly IDocumentAccessService _documentAccess;
    private readonly IConferenceDbContext _db;

    public DocumentsController(
        IFileStorageService fileStorage,
        ICurrentUserService currentUser,
        IDocumentAccessService documentAccess,
        IConferenceDbContext db)
    {
        _fileStorage = fileStorage;
        _currentUser = currentUser;
        _documentAccess = documentAccess;
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
    {
        var currentUserId = RequireOwnerId();
        var isAdmin = _currentUser.IsInRole(RoleNames.Administrator);
        var isOrganizerOrReviewer =
            _currentUser.IsInRole(RoleNames.Organizer) ||
            _currentUser.IsInRole(RoleNames.Reviewer);

        var query = _db.StoredDocuments.AsNoTracking();
        if (!isAdmin && !isOrganizerOrReviewer)
        {
            query = query.Where(x => x.OwnerId == currentUserId);
        }

        var candidates = await query
            .OrderByDescending(x => x.CreatedAtUtc)
            .Take(100)
            .ToListAsync(cancellationToken);

        var results = new List<StoredFileDto>(candidates.Count);
        foreach (var document in candidates)
        {
            var canRead = isAdmin ||
                document.OwnerId == currentUserId ||
                await _documentAccess.CanReadDocumentAsync(
                    document.FileId,
                    document.OwnerId,
                    currentUserId,
                    cancellationToken);

            if (!canRead)
            {
                continue;
            }

            if (await _fileStorage.GetByIdAsync(document.FileId, cancellationToken) is not null)
            {
                results.Add(new StoredFileDto(
                    document.FileId,
                    document.OriginalFileName,
                    document.ContentType,
                    document.FileSize,
                    document.OwnerId,
                    document.CreatedAtUtc));
            }
        }

        return Success(results);
    }

    [HttpPost]
    [PdfUploadSizeLimit]
    public async Task<IActionResult> Upload(
        IFormFile? file,
        CancellationToken cancellationToken)
    {
        if (file is null)
        {
            throw new UserFriendlyException(
                "Vui lòng đính kèm file PDF để tải lên.",
                "PDF_FILE_REQUIRED",
                StatusCodes.Status400BadRequest);
        }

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
        var currentUserId = RequireOwnerId();
        var metadata = await _fileStorage.GetByIdAsync(
            documentId,
            cancellationToken)
            ?? throw new KeyNotFoundException(
                "Không tìm thấy tài liệu PDF.");

        if (!await _documentAccess.CanReadDocumentAsync(
                documentId,
                metadata.OwnerId,
                currentUserId,
                cancellationToken))
        {
            throw new UserFriendlyException(
                "Bạn không có quyền truy cập tài liệu PDF này.",
                "FORBIDDEN",
                StatusCodes.Status403Forbidden);
        }

        var stream = await _fileStorage.OpenReadAsync(
            documentId,
            metadata.OwnerId,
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
        var currentUserId = RequireOwnerId();
        var metadata = await _fileStorage.GetByIdAsync(
            documentId,
            cancellationToken)
            ?? throw new KeyNotFoundException(
                "Không tìm thấy tài liệu PDF.");

        if (!await _documentAccess.CanDeleteDocumentAsync(
                metadata.OwnerId,
                currentUserId,
                cancellationToken))
        {
            throw new UserFriendlyException(
                "Bạn không có quyền xóa tài liệu PDF này.",
                "FORBIDDEN",
                StatusCodes.Status403Forbidden);
        }

        await _fileStorage.DeleteAsync(
            documentId,
            metadata.OwnerId,
            cancellationToken);

        return NoContent();
    }

    private Guid RequireOwnerId() =>
        _currentUser.UserId
        ?? throw new UnauthorizedAccessException(
            "Không xác định được người dùng hiện tại.");

    [AttributeUsage(AttributeTargets.Method)]
    private sealed class PdfUploadSizeLimitAttribute :
        Attribute,
        IResourceFilter,
        IOrderedFilter
    {
        private const long MultipartOverheadBytes = 1_048_576;

        public int Order => int.MinValue;

        public void OnResourceExecuting(ResourceExecutingContext context)
        {
            var feature = context.HttpContext.Features
                .Get<IHttpMaxRequestBodySizeFeature>();

            if (feature is null || feature.IsReadOnly)
            {
                return;
            }

            var options = context.HttpContext.RequestServices
                .GetService<IOptions<FileStorageOptions>>()?.Value
                ?? new FileStorageOptions();

            var maxPdfBytes = options.MaxPdfBytes > 0
                ? options.MaxPdfBytes
                : 25L * 1024 * 1024;

            feature.MaxRequestBodySize =
                maxPdfBytes <= long.MaxValue - MultipartOverheadBytes
                    ? maxPdfBytes + MultipartOverheadBytes
                    : long.MaxValue;
        }

        public void OnResourceExecuted(ResourceExecutedContext context)
        {
        }
    }
}
