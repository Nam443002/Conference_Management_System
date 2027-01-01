using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.AuditLog;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Papers;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Audit.Services;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Application.Reviews.DTOs;
using ConferenceAI.Core.Domain.Conferences;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Core.Domain.Reviews;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.Application.Reviews.Services;

public sealed class ReviewService : IReviewService
{
    private const int MaxActiveAssignmentsPerReviewer = 10;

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
                    .Where(a => a.Status == ReviewAssignmentStatus.Completed &&
                                a.Review != null &&
                                a.Review.Status == ReviewStatus.Submitted)
                    .ToList();
                var scores = completed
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

        var query = BuildAssignmentIncludeQuery();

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
            .Include(p => p.Authors)
            .FirstOrDefaultAsync(p => p.Id == dto.PaperId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy bài báo.", statusCode: 404);

        if (!isAdmin && paper.Conference.CreatedBy != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền phân công phản biện cho hội thảo này.", "FORBIDDEN", 403);

        if (paper.SubmittedByUserId == dto.ReviewerId)
            throw new UserFriendlyException("Không thể phân công tác giả tự phản biện bài báo của chính mình.", "COI_DETECTED", 400);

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

        // UC-07: Kiểm tra xung đột lợi ích (COI) với danh sách đồng tác giả theo email.
        var hasCoAuthorConflict = paper.Authors.Any(a =>
            !string.IsNullOrWhiteSpace(a.Email) &&
            a.Email.Trim().Equals(reviewer.Email.Trim(), StringComparison.OrdinalIgnoreCase));

        if (hasCoAuthorConflict)
        {
            throw new UserFriendlyException(
                "Phát hiện xung đột lợi ích (COI): email người phản biện trùng với tác giả/đồng tác giả của bài báo.",
                "COI_DETECTED",
                400);
        }

        var exists = await _db.ReviewAssignments
            .AnyAsync(ra => ra.PaperId == dto.PaperId && ra.ReviewerId == dto.ReviewerId, ct);

        if (exists)
            throw new UserFriendlyException("Phản biện viên này đã được phân công cho bài báo.");

        var activeLoad = await _db.ReviewAssignments
            .CountAsync(ra =>
                ra.ReviewerId == dto.ReviewerId &&
                (ra.Status == ReviewAssignmentStatus.Assigned || ra.Status == ReviewAssignmentStatus.Accepted),
                ct);

        if (activeLoad >= MaxActiveAssignmentsPerReviewer)
        {
            throw new UserFriendlyException(
                $"Người phản biện đã đạt giới hạn tải công việc ({MaxActiveAssignmentsPerReviewer} bài đang xử lý).",
                "REVIEWER_OVERLOADED",
                400);
        }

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
        {
            var previousStatus = paper.Status;
            paper.ChangeStatus(PaperStatus.UnderReview, currentUserId);
            _db.PaperStatusHistories.Add(new Domain.Papers.PaperStatusHistory(
                paper.Id,
                previousStatus,
                PaperStatus.UnderReview,
                currentUserId,
                $"Chuyển sang đang phản biện khi phân công {reviewer.Email}."));
        }

        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Create,
            "ReviewAssignment",
            assignment.Id.ToString(),
            paper.ConferenceId,
            $"Phân công {reviewer.Email} phản biện bài {paper.Code}",
            ct);

        var loaded = await BuildAssignmentIncludeQuery()
            .FirstAsync(ra => ra.Id == assignment.Id, ct);

        return MapToDto(loaded, reviewer);
    }

    public async Task CancelAssignmentAsync(Guid assignmentId, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var assignment = await _db.ReviewAssignments
            .Include(ra => ra.Paper)
                .ThenInclude(p => p.Conference)
            .Include(ra => ra.Review)
            .FirstOrDefaultAsync(ra => ra.Id == assignmentId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy phân công phản biện.", statusCode: 404);

        if (!isAdmin && assignment.Paper.Conference.CreatedBy != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền hủy phân công phản biện này.", "FORBIDDEN", 403);

        if (assignment.Status == ReviewAssignmentStatus.Completed ||
            assignment.Review?.Status == ReviewStatus.Submitted)
        {
            throw new UserFriendlyException(
                "Không thể hủy phân công đã nộp đánh giá chính thức.",
                "REVIEW_ALREADY_SUBMITTED",
                400);
        }

        var conferenceId = assignment.Paper.ConferenceId;
        var paperCode = assignment.Paper.Code;

        _db.ReviewAssignments.Remove(assignment);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Delete,
            "ReviewAssignment",
            assignmentId.ToString(),
            conferenceId,
            $"Hủy phân công phản biện bài {paperCode}",
            ct);
    }

    public async Task<ReviewAssignmentDto> AcceptAssignmentAsync(Guid assignmentId, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();

        var assignment = await BuildAssignmentIncludeQuery()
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

        var assignment = await BuildAssignmentIncludeQuery()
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

    public async Task<ReviewAssignmentDto> SaveDraftReviewAsync(
        Guid assignmentId,
        SubmitReviewDto dto,
        CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();

        var assignment = await BuildAssignmentIncludeQuery()
            .FirstOrDefaultAsync(ra => ra.Id == assignmentId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy phân công phản biện.", statusCode: 404);

        if (assignment.ReviewerId != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền lưu nháp cho phân công này.", "FORBIDDEN", 403);

        if (assignment.Status == ReviewAssignmentStatus.Declined)
            throw new UserFriendlyException("Không thể lưu nháp cho lời mời đã từ chối.");

        if (assignment.Review?.Status == ReviewStatus.Submitted)
        {
            throw new UserFriendlyException(
                "Phản biện đã được gửi chính thức, không thể lưu nháp hoặc chỉnh sửa.",
                "REVIEW_LOCKED",
                400);
        }

        if (dto.Score < 0 || dto.Score > 10)
            throw new UserFriendlyException("Điểm đánh giá phải nằm trong khoảng từ 0 đến 10.");

        var conferenceCriteria = await _db.ReviewCriteria
            .Where(c => c.ConferenceId == assignment.Paper.ConferenceId)
            .ToListAsync(ct);

        ValidateCriteriaScores(conferenceCriteria, dto.CriteriaScores, requireAllCriteria: false);

        if (assignment.Status == ReviewAssignmentStatus.Assigned)
            assignment.AcceptInvitation();

        Review review;
        if (assignment.Review is null)
        {
            review = Review.CreateDraft(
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
            review = assignment.Review;
            review.SaveDraft(
                dto.Score,
                dto.EvaluationSummary,
                dto.Recommendation,
                dto.Strengths,
                dto.Weaknesses,
                dto.DetailedComments,
                dto.ConfidentialCommentsToChair,
                currentUserId);
        }

        SyncCriteriaScores(review, dto.CriteriaScores);
        await _db.SaveChangesAsync(ct);

        var reviewer = await _db.Users.FirstOrDefaultAsync(u => u.Id == currentUserId, ct);
        var updated = await BuildAssignmentIncludeQuery()
            .FirstAsync(ra => ra.Id == assignmentId, ct);

        return MapToDto(updated, reviewer);
    }

    public async Task<ReviewAssignmentDto> SubmitReviewAsync(
        Guid assignmentId,
        SubmitReviewDto dto,
        CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();

        var assignment = await BuildAssignmentIncludeQuery()
            .FirstOrDefaultAsync(ra => ra.Id == assignmentId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy phân công phản biện.", statusCode: 404);

        if (assignment.ReviewerId != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền nộp phản biện cho phân công này.", "FORBIDDEN", 403);

        if (assignment.Status == ReviewAssignmentStatus.Declined)
            throw new UserFriendlyException("Không thể nộp đánh giá cho lời mời đã từ chối.");

        if (assignment.Review?.Status == ReviewStatus.Submitted)
        {
            throw new UserFriendlyException(
                "Phản biện đã được gửi chính thức và đã bị khóa, không thể chỉnh sửa.",
                "REVIEW_LOCKED",
                400);
        }

        if (dto.Score < 0 || dto.Score > 10)
            throw new UserFriendlyException("Điểm đánh giá phải nằm trong khoảng từ 0 đến 10.");

        if (string.IsNullOrWhiteSpace(dto.EvaluationSummary))
            throw new UserFriendlyException("Tóm tắt đánh giá không được để trống.");

        var conferenceCriteria = await _db.ReviewCriteria
            .Where(c => c.ConferenceId == assignment.Paper.ConferenceId)
            .ToListAsync(ct);

        ValidateCriteriaScores(conferenceCriteria, dto.CriteriaScores, requireAllCriteria: conferenceCriteria.Count > 0);

        if (assignment.Status == ReviewAssignmentStatus.Assigned)
            assignment.AcceptInvitation();

        Review review;
        if (assignment.Review is null)
        {
            review = new Review(
                assignment.Id,
                dto.Score,
                dto.EvaluationSummary,
                dto.Recommendation,
                dto.Strengths,
                dto.Weaknesses,
                dto.DetailedComments,
                dto.ConfidentialCommentsToChair,
                currentUserId,
                ReviewStatus.Draft);

            _db.Reviews.Add(review);
        }
        else
        {
            review = assignment.Review;
            review.Update(
                dto.Score,
                dto.EvaluationSummary,
                dto.Recommendation,
                dto.Strengths,
                dto.Weaknesses,
                dto.DetailedComments,
                dto.ConfidentialCommentsToChair,
                currentUserId);
        }

        SyncCriteriaScores(review, dto.CriteriaScores);
        review.Submit(assignment.PaperId, currentUserId);
        assignment.MarkCompleted();

        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Update,
            "Review",
            assignment.Id.ToString(),
            assignment.Paper.ConferenceId,
            $"Nộp chính thức đánh giá phản biện cho bài {assignment.Paper.Code}",
            ct);

        var reviewer = await _db.Users.FirstOrDefaultAsync(u => u.Id == currentUserId, ct);
        var updated = await BuildAssignmentIncludeQuery()
            .FirstAsync(ra => ra.Id == assignmentId, ct);

        return MapToDto(updated, reviewer);
    }

    private IQueryable<ReviewAssignment> BuildAssignmentIncludeQuery() =>
        _db.ReviewAssignments
            .Include(ra => ra.Paper)
                .ThenInclude(p => p.Conference)
            .Include(ra => ra.Review)
                .ThenInclude(r => r!.CriteriaScores)
                    .ThenInclude(cs => cs.ReviewCriterion);

    private static void ValidateCriteriaScores(
        IReadOnlyList<ReviewCriterion> conferenceCriteria,
        IReadOnlyList<CriteriaScoreInputDto>? scoreInputs,
        bool requireAllCriteria)
    {
        if (scoreInputs is null || scoreInputs.Count == 0)
        {
            if (requireAllCriteria && conferenceCriteria.Count > 0)
            {
                throw new UserFriendlyException(
                    "Vui lòng nhập đầy đủ điểm cho các tiêu chí phản biện của hội thảo.",
                    "CRITERIA_SCORES_REQUIRED",
                    400);
            }

            return;
        }

        var criteriaMap = conferenceCriteria.ToDictionary(c => c.Id);
        var seen = new HashSet<Guid>();

        foreach (var input in scoreInputs)
        {
            if (!criteriaMap.TryGetValue(input.ReviewCriterionId, out var criterion))
            {
                throw new UserFriendlyException(
                    "Tiêu chí chấm điểm không thuộc hội thảo của bài báo.",
                    "INVALID_CRITERION",
                    400);
            }

            if (!seen.Add(input.ReviewCriterionId))
            {
                throw new UserFriendlyException(
                    $"Tiêu chí '{criterion.Name}' bị gửi trùng lặp.",
                    "DUPLICATE_CRITERION_SCORE",
                    400);
            }

            if (input.Score < 0 || input.Score > criterion.MaxScore)
            {
                throw new UserFriendlyException(
                    $"Điểm cho tiêu chí '{criterion.Name}' phải nằm trong khoảng từ 0 đến {criterion.MaxScore}.",
                    "CRITERION_SCORE_OUT_OF_RANGE",
                    400);
            }
        }

        if (requireAllCriteria && seen.Count < conferenceCriteria.Count)
        {
            throw new UserFriendlyException(
                "Vui lòng nhập đầy đủ điểm cho tất cả tiêu chí phản biện của hội thảo.",
                "CRITERIA_SCORES_REQUIRED",
                400);
        }
    }

    private void SyncCriteriaScores(
        Review review,
        IReadOnlyList<CriteriaScoreInputDto>? scoreInputs)
    {
        if (scoreInputs is null)
            return;

        var existingMap = review.CriteriaScores.ToDictionary(cs => cs.ReviewCriterionId);

        foreach (var input in scoreInputs)
        {
            if (existingMap.TryGetValue(input.ReviewCriterionId, out var existing))
            {
                existing.UpdateScore(input.Score, input.Comments);
            }
            else
            {
                var score = new ReviewCriteriaScore(
                    review.Id,
                    input.ReviewCriterionId,
                    input.Score,
                    input.Comments);
                review.CriteriaScores.Add(score);
                _db.ReviewCriteriaScores.Add(score);
            }
        }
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
                    Status = ra.Review.Status,
                    SubmittedAt = ra.Review.SubmittedAt,
                    CreatedAt = ra.Review.CreatedAt,
                    CriteriaScores = ra.Review.CriteriaScores
                        .Select(cs => new CriteriaScoreDto
                        {
                            ReviewCriterionId = cs.ReviewCriterionId,
                            CriterionName = cs.ReviewCriterion?.Name ?? string.Empty,
                            Weight = cs.ReviewCriterion?.Weight ?? 1.0,
                            MaxScore = cs.ReviewCriterion?.MaxScore ?? 10.0,
                            Score = cs.Score,
                            Comments = cs.Comments
                        })
                        .ToList()
                        .AsReadOnly()
                }
        };

    private Guid GetCurrentUserId() =>
        _currentUserService.UserId
        ?? throw new UnauthorizedAccessException("Người dùng chưa đăng nhập.");
}
