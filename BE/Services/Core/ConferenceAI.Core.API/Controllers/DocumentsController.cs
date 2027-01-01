using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Domain.Documents;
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
    private readonly string _storageRoot;

    public DocumentsController(
        IFileStorageService fileStorage,
        ICurrentUserService currentUser,
        IDocumentAccessService documentAccess,
        IConferenceDbContext db,
        IOptions<FileStorageOptions> storageOptions,
        IHostEnvironment hostEnvironment)
    {
        _fileStorage = fileStorage;
        _currentUser = currentUser;
        _documentAccess = documentAccess;
        _db = db;

        var configuredRoot = string.IsNullOrWhiteSpace(storageOptions.Value.RootPath)
            ? "storage/uploads"
            : storageOptions.Value.RootPath;
        _storageRoot = Path.IsPathRooted(configuredRoot)
            ? configuredRoot
            : Path.Combine(hostEnvironment.ContentRootPath, configuredRoot);
    }

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
    {
        var currentUserId = RequireOwnerId();
        var isAdmin = _currentUser.IsInRole(RoleNames.Administrator);
        var isOrganizer = _currentUser.IsInRole(RoleNames.Organizer);
        var isReviewer = _currentUser.IsInRole(RoleNames.Reviewer);

        IQueryable<StoredDocument> query = _db.StoredDocuments.AsNoTracking();
        if (!isAdmin)
        {
            if (isOrganizer || isReviewer)
            {
                // Truy vấn tập hợp 1 lần thay vì gọi CanReadDocumentAsync lặp N+1.
                var matchingPapers = _db.Papers
                    .AsNoTracking()
                    .Where(paper =>
                        (isOrganizer && paper.Conference.CreatedBy == currentUserId) ||
                        (isReviewer && paper.ReviewAssignments.Any(a =>
                            a.ReviewerId == currentUserId &&
                            a.Status != ReviewAssignmentStatus.Declined)));

                var directIds = await matchingPapers
                    .Where(paper => paper.DocumentId.HasValue)
                    .Select(paper => paper.DocumentId!.Value)
                    .ToListAsync(cancellationToken);

                var versionIds = await matchingPapers
                    .SelectMany(paper => paper.Versions.Select(v => v.DocumentId))
                    .ToListAsync(cancellationToken);

                var accessibleFileIds = directIds
                    .Concat(versionIds)
                    .Select(id => id.ToString("N"))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                query = accessibleFileIds.Count > 0
                    ? query.Where(x => x.OwnerId == currentUserId || accessibleFileIds.Contains(x.FileId))
                    : query.Where(x => x.OwnerId == currentUserId);
            }
            else
            {
                query = query.Where(x => x.OwnerId == currentUserId);
            }
        }

        var documents = await query
            .OrderByDescending(x => x.CreatedAtUtc)
            .Take(100)
            .ToListAsync(cancellationToken);

        var results = documents
            .Where(doc => System.IO.File.Exists(Path.Combine(_storageRoot, doc.FileId + ".pdf")))
            .Select(doc => new StoredFileDto(
                doc.FileId,
                doc.OriginalFileName,
                doc.ContentType,
                doc.FileSize,
                doc.OwnerId,
                doc.CreatedAtUtc))
            .ToList();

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

        var downloadFileName = await _documentAccess.ResolveDownloadFileNameAsync(
            documentId,
            metadata.OriginalFileName,
            metadata.OwnerId,
            currentUserId,
            cancellationToken);

        var stream = await _fileStorage.OpenReadAsync(
            documentId,
            metadata.OwnerId,
            cancellationToken);

        return File(
            stream,
            metadata.ContentType,
            downloadFileName,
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
