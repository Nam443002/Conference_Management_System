using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Infrastructure.FileStorage;
using ConferenceAI.InfrastructureBase.FileStorage;
using ConferenceAI.WebAPIBase.Controllers;
using ConferenceAI.WebAPIBase.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;

namespace ConferenceAI.Core.API.Controllers;

[Authorize]
[Route("api/documents")]
public sealed class DocumentsController : ApiControllerBase
{
    private readonly IFileStorageService _fileStorage;
    private readonly IDocumentAccessService _documentAccess;
    private readonly ICurrentUserService _currentUser;

    public DocumentsController(
        IFileStorageService fileStorage,
        IDocumentAccessService documentAccess,
        ICurrentUserService currentUser)
    {
        _fileStorage = fileStorage;
        _documentAccess = documentAccess;
        _currentUser = currentUser;
    }

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
    {
        var documents = await _documentAccess.ListAsync(
            RequireOwnerId(),
            CanReadAllDocuments(),
            limit: 100,
            cancellationToken);

        return Success(documents);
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
        var ownerId = RequireOwnerId();
        var canReadAll = CanReadAllDocuments();
        var metadata = await _documentAccess.GetAccessibleAsync(
            documentId,
            ownerId,
            canReadAll,
            cancellationToken)
            ?? throw new KeyNotFoundException(
                "Không tìm thấy tài liệu PDF.");
        var stream = await _documentAccess.OpenReadAccessibleAsync(
            documentId,
            ownerId,
            canReadAll,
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
        await _documentAccess.DeleteAccessibleAsync(
            documentId,
            RequireOwnerId(),
            CanReadAllDocuments(),
            CanDeleteAnyDocument(),
            cancellationToken);

        return NoContent();
    }

    // shortcut: Reviewer currently has read access to all StoredDocuments until PaperVersion/ReviewAssignment APIs link assignments to document IDs.
    private bool CanReadAllDocuments() =>
        _currentUser.IsInRole(RoleNames.Administrator) ||
        _currentUser.IsInRole(RoleNames.Organizer) ||
        _currentUser.IsInRole(RoleNames.Reviewer);

    private bool CanDeleteAnyDocument() =>
        _currentUser.IsInRole(RoleNames.Administrator);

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
