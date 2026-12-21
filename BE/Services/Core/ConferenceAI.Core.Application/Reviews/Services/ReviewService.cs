using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.AuditLog;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Papers;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Audit.Services;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Application.Reviews.DTOs;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Core.Domain.Reviews;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.Application.Reviews.Services;

public sealed class ReviewService : IReviewService
{
    private readonly IConferenceDbContext _db;
    private readonly ICurrentUserService _currentUserService;
    private readonly IAuditLogService _auditLogService;

    public ReviewService(
        IConferenceDbContext db,
        ICurrentUserService currentUserService,
        IAuditLogService auditLogService)
    {
        _db = db;
        _currentUserService = currentUserService;
        _auditLogService = auditLogService;
    }

    public async Task<IReadOnlyList<ReviewerCandidateDto>> GetReviewerCandidatesAsync(
        CancellationToken ct = default)
    {
        var reviewers = await _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .Where(u => u.Status == UserStatus.Active &&
                        u.UserRoles.Any(ur => ur.Role.Name == RoleNames.Reviewer))
            .OrderBy(u => u.FullName)
            .ToListAsync(ct);

        var reviewerIds = reviewers.Select(r => r.Id).ToList();

        var assignments = await _db.ReviewAssignments
            .Include(ra => ra.Review)
            .Where(ra => reviewerIds.Contains(ra.ReviewerId))
            .ToListAsync(ct);

        return reviewers
            .Select(r =>
            {
                var userAssignments = assignments.Where(a => a.ReviewerId == r.Id).ToList();
                var completed = userAssignments
                    .Where(a => a.Status == ReviewAssignmentStatus.Completed)
                    .ToList();
                var scores = completed
                    .Where(a => a.Review != null)
                    .Select(a => a.Review!.Score)
                    .ToList();

                return new ReviewerCandidateDto
                {
                    UserId = r.Id,
                    FullName = r.FullName,
                    Email = r.Email,
                    Organization = r.Organization,
                    AcademicTitle = r.AcademicTitle,
                    ResearchFields = r.ResearchFields,
                    ActiveAssignmentsCount = userAssignments.Count(a =>
                        a.Status is ReviewAssignmentStatus.Assigned or ReviewAssignmentStatus.Accepted),
                    CompletedReviewsCount = completed.Count,
                    AverageScoreGiven = scores.Count > 0 ? Math.Round(scores.Average(), 2) : null
                };
            })
            .ToList()
            .AsReadOnly();
    }

    public async Task<IReadOnlyList<ReviewAssignmentDto>> GetAssignmentsAsync(
        Guid? paperId = null,
        bool mineOnly = false,
        CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);
        var isOrganizer = _currentUserService.IsInRole(RoleNames.Organizer);

        var query = _db.ReviewAssignments
            .Include(ra => ra.Paper)
                .ThenInclude(p => p.Conference)
            .Include(ra => ra.Review)
            .AsQueryable();

        if (mineOnly || (!isAdmin && !isOrganizer))
        {
            query = query.Where(ra => ra.ReviewerId == currentUserId);
        }
        else if (!isAdmin)
        {
            query = query.Where(ra =>
                ra.Paper.Conference.CreatedBy == currentUserId ||
                ra.ReviewerId == currentUserId);
        }

        if (paperId.HasValue)
            query = query.Where(ra => ra.PaperId == paperId.Value);

        var list = await query
            .OrderByDescending(ra => ra.AssignedDate)
            .ToListAsync(ct);

        var reviewerIds = list.Select(x => x.ReviewerId).Distinct().ToList();
        var reviewerMap = await _db.Users
            .Where(u => reviewerIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, ct);

        return list
            .Select(ra => MapToDto(ra, reviewerMap.GetValueOrDefault(ra.ReviewerId)))
            .ToList()
            .AsReadOnly();
    }

    public async Task<ReviewAssignmentDto> AssignReviewerAsync(
        AssignReviewerDto dto,
        CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var paper = await _db.Papers
            .Include(p => p.Conference)
            .FirstOrDefaultAsync(p => p.Id == dto.PaperId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy bài báo.", statusCode: 404);

        if (!isAdmin && paper.Conference.CreatedBy != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền phân công phản biện cho hội thảo này.", "FORBIDDEN", 403);

        if (paper.SubmittedByUserId == dto.ReviewerId)
            throw new UserFriendlyException("Không thể phân công tác giả tự phản biện bài báo của chính mình.");

        var reviewer = await _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == dto.ReviewerId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy tài khoản phản biện.", statusCode: 404);

        if (reviewer.Status != UserStatus.Active ||
            reviewer.UserRoles.All(ur => ur.Role.Name != RoleNames.Reviewer))
        {
            throw new UserFriendlyException("Người dùng này không có vai trò Reviewer đang hoạt động.");
        }

        var exists = await _db.ReviewAssignments
            .AnyAsync(ra => ra.PaperId == dto.PaperId && ra.ReviewerId == dto.ReviewerId, ct);

        if (exists)
            throw new UserFriendlyException("Phản biện viên này đã được phân công cho bài báo.");

        var dueDate = dto.DueDate == default
            ? DateTime.UtcNow.AddDays(14)
            : dto.DueDate;

        var assignment = new ReviewAssignment(
            paper.Id,
            reviewer.Id,
            dueDate,
            dto.InvitationNote,
            currentUserId);

        _db.ReviewAssignments.Add(assignment);

        if (paper.Status == PaperStatus.Submitted)
            paper.ChangeStatus(PaperStatus.UnderReview, currentUserId);

        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Create,
            "ReviewAssignment",
            assignment.Id.ToString(),
            paper.ConferenceId,
            $"Phân công {reviewer.Email} phản biện bài {paper.Code}",
            ct);

        var loaded = await _db.ReviewAssignments
            .Include(ra => ra.Paper)
                .ThenInclude(p => p.Conference)
            .Include(ra => ra.Review)
            .FirstAsync(ra => ra.Id == assignment.Id, ct);

        return MapToDto(loaded, reviewer);
    }

    public async Task<ReviewAssignmentDto> AcceptAssignmentAsync(Guid assignmentId, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();

        var assignment = await _db.ReviewAssignments
            .Include(ra => ra.Paper)
                .ThenInclude(p => p.Conference)
            .Include(ra => ra.Review)
            .FirstOrDefaultAsync(ra => ra.Id == assignmentId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy phân công phản biện.", statusCode: 404);

        if (assignment.ReviewerId != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền thao tác trên phân công này.", "FORBIDDEN", 403);

        if (assignment.Status != ReviewAssignmentStatus.Assigned)
            throw new UserFriendlyException("Chỉ có thể chấp nhận lời mời đang ở trạng thái Chờ phản hồi.");

        assignment.AcceptInvitation();
        await _db.SaveChangesAsync(ct);

        var reviewer = await _db.Users.FirstOrDefaultAsync(u => u.Id == currentUserId, ct);
        return MapToDto(assignment, reviewer);
    }

    public async Task<ReviewAssignmentDto> DeclineAssignmentAsync(
        Guid assignmentId,
        DeclineAssignmentDto dto,
        CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();

        var assignment = await _db.ReviewAssignments
            .Include(ra => ra.Paper)
                .ThenInclude(p => p.Conference)
            .Include(ra => ra.Review)
            .FirstOrDefaultAsync(ra => ra.Id == assignmentId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy phân công phản biện.", statusCode: 404);

        if (assignment.ReviewerId != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền thao tác trên phân công này.", "FORBIDDEN", 403);

        if (assignment.Status is not (ReviewAssignmentStatus.Assigned or ReviewAssignmentStatus.Accepted))
            throw new UserFriendlyException("Không thể từ chối phân công đã hoàn tất hoặc đã từ chối.");

        assignment.DeclineInvitation(dto.Reason);
        await _db.SaveChangesAsync(ct);

        var reviewer = await _db.Users.FirstOrDefaultAsync(u => u.Id == currentUserId, ct);
        return MapToDto(assignment, reviewer);
    }

    public async Task<ReviewAssignmentDto> SubmitReviewAsync(
        Guid assignmentId,
        SubmitReviewDto dto,
        CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();

        var assignment = await _db.ReviewAssignments
            .Include(ra => ra.Paper)
                .ThenInclude(p => p.Conference)
            .Include(ra => ra.Review)
            .FirstOrDefaultAsync(ra => ra.Id == assignmentId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy phân công phản biện.", statusCode: 404);

        if (assignment.ReviewerId != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền nộp phản biện cho phân công này.", "FORBIDDEN", 403);

        if (assignment.Status == ReviewAssignmentStatus.Declined)
            throw new UserFriendlyException("Không thể nộp đánh giá cho lời mời đã từ chối.");

        if (dto.Score < 0 || dto.Score > 10)
            throw new UserFriendlyException("Điểm đánh giá phải nằm trong khoảng từ 0 đến 10.");

        if (string.IsNullOrWhiteSpace(dto.EvaluationSummary))
            throw new UserFriendlyException("Tóm tắt đánh giá không được để trống.");

        if (assignment.Status == ReviewAssignmentStatus.Assigned)
            assignment.AcceptInvitation();

        if (assignment.Review is null)
        {
            var review = new Review(
                assignment.Id,
                dto.Score,
                dto.EvaluationSummary,
                dto.Recommendation,
                dto.Strengths,
                dto.Weaknesses,
                dto.DetailedComments,
                dto.ConfidentialCommentsToChair,
                currentUserId);

            _db.Reviews.Add(review);
        }
        else
        {
            assignment.Review.Update(
                dto.Score,
                dto.EvaluationSummary,
                dto.Recommendation,
                dto.Strengths,
                dto.Weaknesses,
                dto.DetailedComments,
                dto.ConfidentialCommentsToChair,
                currentUserId);
        }

        assignment.MarkCompleted();
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Update,
            "Review",
            assignment.Id.ToString(),
            assignment.Paper.ConferenceId,
            $"Nộp đánh giá phản biện cho bài {assignment.Paper.Code}",
            ct);

        var reviewer = await _db.Users.FirstOrDefaultAsync(u => u.Id == currentUserId, ct);
        var updated = await _db.ReviewAssignments
            .Include(ra => ra.Paper)
                .ThenInclude(p => p.Conference)
            .Include(ra => ra.Review)
            .FirstAsync(ra => ra.Id == assignmentId, ct);

        return MapToDto(updated, reviewer);
    }

    private static ReviewAssignmentDto MapToDto(
        ReviewAssignment ra,
        User? reviewer) =>
        new()
        {
            Id = ra.Id,
            PaperId = ra.PaperId,
            PaperCode = ra.Paper.Code,
            PaperTitle = ra.Paper.Title,
            PaperAbstract = ra.Paper.Abstract,
            ConferenceAcronym = ra.Paper.Conference.Acronym,
            ReviewerId = ra.ReviewerId,
            ReviewerName = reviewer?.FullName ?? "Phản biện viên",
            ReviewerEmail = reviewer?.Email ?? string.Empty,
            Status = ra.Status,
            AssignedDate = ra.AssignedDate,
            DueDate = ra.DueDate,
            InvitationNote = ra.InvitationNote,
            ResponseDate = ra.ResponseDate,
            ResponseReason = ra.ResponseReason,
            Review = ra.Review is null
                ? null
                : new ReviewDetailDto
                {
                    Id = ra.Review.Id,
                    Score = ra.Review.Score,
                    EvaluationSummary = ra.Review.EvaluationSummary,
                    Strengths = ra.Review.Strengths,
                    Weaknesses = ra.Review.Weaknesses,
                    DetailedComments = ra.Review.DetailedComments,
                    ConfidentialCommentsToChair = ra.Review.ConfidentialCommentsToChair,
                    Recommendation = ra.Review.Recommendation,
                    CreatedAt = ra.Review.CreatedAt
                }
        };

    private Guid GetCurrentUserId() =>
        _currentUserService.UserId
        ?? throw new UnauthorizedAccessException("Người dùng chưa đăng nhập.");
}
