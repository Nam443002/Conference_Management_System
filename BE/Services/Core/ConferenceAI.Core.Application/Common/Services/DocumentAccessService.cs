using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.Application.Common.Services;

public sealed class DocumentAccessService : IDocumentAccessService
{
    private readonly IConferenceDbContext _db;
    private readonly ICurrentUserService _currentUserService;

    public DocumentAccessService(
        IConferenceDbContext db,
        ICurrentUserService currentUserService)
    {
        _db = db;
        _currentUserService = currentUserService;
    }

    public async Task<bool> CanReadDocumentAsync(
        string documentId,
        Guid fileOwnerId,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return false;
        }

        if (userId == fileOwnerId)
        {
            return true;
        }

        if (await UserHasRoleAsync(userId, RoleNames.Administrator, cancellationToken))
        {
            return true;
        }

        if (!Guid.TryParse(documentId, out var documentGuid))
        {
            return false;
        }

        var isOrganizer = await UserHasRoleAsync(userId, RoleNames.Organizer, cancellationToken);
        var isReviewer = await UserHasRoleAsync(userId, RoleNames.Reviewer, cancellationToken);

        if (!isOrganizer && !isReviewer)
        {
            return false;
        }

        return await _db.Papers.AnyAsync(
            paper =>
                (paper.DocumentId == documentGuid ||
                 paper.Versions.Any(version => version.DocumentId == documentGuid)) &&
                ((isOrganizer && paper.Conference.CreatedBy == userId) ||
                 (isReviewer && paper.ReviewAssignments.Any(assignment =>
                     assignment.ReviewerId == userId &&
                     assignment.Status != ReviewAssignmentStatus.Declined))),
            cancellationToken);
    }

    public async Task<string> ResolveDownloadFileNameAsync(
        string documentId,
        string originalFileName,
        Guid fileOwnerId,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == fileOwnerId ||
            await UserHasRoleAsync(userId, RoleNames.Administrator, cancellationToken))
        {
            return originalFileName;
        }

        if (!Guid.TryParse(documentId, out var documentGuid))
        {
            return "blind_manuscript.pdf";
        }

        var paperInfo = await _db.Papers
            .Where(p => p.DocumentId == documentGuid || p.Versions.Any(v => v.DocumentId == documentGuid))
            .Select(p => new
            {
                p.Code,
                p.SubmittedByUserId,
                ConferenceCreatedBy = p.Conference.CreatedBy,
                VersionNumber = p.Versions
                    .Where(v => v.DocumentId == documentGuid)
                    .OrderByDescending(v => v.VersionNumber)
                    .Select(v => (int?)v.VersionNumber)
                    .FirstOrDefault()
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (paperInfo is null)
        {
            return "blind_manuscript.pdf";
        }

        var isOrganizerOwner =
            await UserHasRoleAsync(userId, RoleNames.Organizer, cancellationToken) &&
            paperInfo.ConferenceCreatedBy == userId;

        if (isOrganizerOwner || paperInfo.SubmittedByUserId == userId)
        {
            return originalFileName;
        }

        // Double-blind: ẩn tên tệp gốc khi Reviewer tải bản thảo để tránh lộ thông tin tác giả.
        var ext = Path.GetExtension(originalFileName);
        if (string.IsNullOrWhiteSpace(ext))
        {
            ext = ".pdf";
        }

        return paperInfo.VersionNumber.HasValue
            ? $"{paperInfo.Code}_v{paperInfo.VersionNumber.Value}{ext}"
            : $"{paperInfo.Code}_blind{ext}";
    }

    public async Task<bool> CanDeleteDocumentAsync(
        Guid fileOwnerId,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return false;
        }

        if (userId == fileOwnerId)
        {
            return true;
        }

        return await UserHasRoleAsync(userId, RoleNames.Administrator, cancellationToken);
    }

    private async Task<bool> UserHasRoleAsync(
        Guid userId,
        string roleName,
        CancellationToken cancellationToken)
    {
        if (_currentUserService.UserId == userId &&
            _currentUserService.IsInRole(roleName))
        {
            return true;
        }

        return await _db.UserRoles.AnyAsync(
            ur => ur.UserId == userId && ur.Role.Name == roleName,
            cancellationToken);
    }
}
