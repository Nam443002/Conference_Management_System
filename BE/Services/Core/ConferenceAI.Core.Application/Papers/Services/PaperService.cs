using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.AuditLog;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Conferences;
using ConferenceAI.Constants.Papers;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Audit.Services;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Application.Papers.DTOs;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Core.Domain.Papers;
using ConferenceAI.Core.Domain.Reviews;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.Application.Papers.Services;

public sealed class PaperService : IPaperService
{
    private readonly IConferenceDbContext _db;
    private readonly ICurrentUserService _currentUserService;
    private readonly IAuditLogService _auditLogService;

    public PaperService(
        IConferenceDbContext db,
        ICurrentUserService currentUserService,
        IAuditLogService auditLogService)
    {
        _db = db;
        _currentUserService = currentUserService;
        _auditLogService = auditLogService;
    }

    public async Task<IReadOnlyList<PaperDto>> GetPapersAsync(
        Guid? conferenceId = null,
        PaperStatus? status = null,
        string? search = null,
        CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);
        var isOrganizer = _currentUserService.IsInRole(RoleNames.Organizer);
        var isReviewer = _currentUserService.IsInRole(RoleNames.Reviewer);

        var query = BuildPaperIncludeQuery();

        if (!isAdmin)
        {
            query = query.Where(p =>
                (isOrganizer && p.Conference.CreatedBy == currentUserId) ||
                p.SubmittedByUserId == currentUserId ||
                (isReviewer && p.ReviewAssignments.Any(ra =>
                    ra.ReviewerId == currentUserId &&
                    ra.Status != ReviewAssignmentStatus.Declined)));
        }

        if (conferenceId.HasValue)
            query = query.Where(p => p.ConferenceId == conferenceId.Value);

        if (status.HasValue)
            query = query.Where(p => p.Status == status.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(p =>
                p.Title.ToLower().Contains(term) ||
                p.Code.ToLower().Contains(term) ||
                (p.Keywords != null && p.Keywords.ToLower().Contains(term)));
        }

        var papers = await query
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync(ct);

        var reviewerNames = await LoadReviewerNamesAsync(papers, ct);

        return papers
            .Select(p => MapToPaperDto(p, currentUserId, isAdmin, reviewerNames))
            .ToList()
            .AsReadOnly();
    }

    public async Task<PaperDto> GetPaperByIdAsync(Guid id, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var paper = await BuildPaperIncludeQuery()
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy bài báo.", statusCode: 404);

        EnsureCanViewPaper(paper, currentUserId, isAdmin);

        var reviewerNames = await LoadReviewerNamesAsync(new[] { paper }, ct);
        return MapToPaperDto(paper, currentUserId, isAdmin, reviewerNames);
    }

    public async Task<PaperDto> SubmitPaperAsync(CreatePaperDto dto, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();

        var submitter = await _db.Users
            .FirstOrDefaultAsync(u => u.Id == currentUserId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy tài khoản người dùng.", "USER_NOT_FOUND", 401);

        if (submitter.Status != UserStatus.Active)
        {
            throw new UserFriendlyException(
                "Tài khoản của bạn chưa được kích hoạt hoặc đang bị khóa.",
                "USER_INACTIVE",
                403);
        }

        var conference = await _db.Conferences
            .Include(c => c.Topics)
            .Include(c => c.Deadlines)
            .FirstOrDefaultAsync(c => c.Id == dto.ConferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        if (conference.Status != ConferenceStatus.OpenForSubmission)
        {
            throw new UserFriendlyException(
                "Hội thảo hiện không mở cổng nhận bài báo.",
                "CONFERENCE_NOT_OPEN",
                400);
        }

        var submissionDeadlines = conference.Deadlines
            .Where(d => d.Type is DeadlineType.FullPaperSubmission or DeadlineType.AbstractSubmission)
            .ToList();

        if (submissionDeadlines.Count > 0 &&
            submissionDeadlines.Max(d => d.DueDate) < DateTime.UtcNow)
        {
            throw new UserFriendlyException(
                "Đã quá hạn nộp bài cho hội thảo này.",
                "SUBMISSION_DEADLINE_PASSED",
                400);
        }

        if (string.IsNullOrWhiteSpace(dto.Title))
            throw new UserFriendlyException("Tiêu đề bài báo không được để trống.");

        if (string.IsNullOrWhiteSpace(dto.Abstract))
            throw new UserFriendlyException("Tóm tắt bài báo không được để trống.");

        if (dto.PrimaryTopicId.HasValue &&
            conference.Topics.All(t => t.Id != dto.PrimaryTopicId.Value))
        {
            throw new UserFriendlyException("Chủ đề được chọn không thuộc hội thảo này.");
        }

        var shortSuffix = Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
        var code = $"{conference.Acronym}-{DateTime.UtcNow.Year}-{shortSuffix}";

        if (dto.DocumentId.HasValue && dto.DocumentId.Value == Guid.Empty)
            throw new UserFriendlyException("DocumentId không hợp lệ.");

        var initialStatus = dto.SaveAsDraft ? PaperStatus.Draft : PaperStatus.Submitted;

        var paper = new Paper(
            conference.Id,
            code,
            dto.Title,
            dto.Abstract,
            currentUserId,
            dto.PrimaryTopicId,
            dto.Keywords,
            dto.DocumentId,
            initialStatus);

        if (dto.Authors is { Count: > 0 })
        {
            for (var i = 0; i < dto.Authors.Count; i++)
            {
                var authorDto = dto.Authors[i];
                if (string.IsNullOrWhiteSpace(authorDto.FullName) ||
                    string.IsNullOrWhiteSpace(authorDto.Email))
                {
                    throw new UserFriendlyException("Thông tin tác giả (họ tên và email) không được để trống.");
                }

                paper.Authors.Add(new PaperAuthor(
                    paper.Id,
                    authorDto.FullName,
                    authorDto.Email,
                    string.IsNullOrWhiteSpace(authorDto.Organization) ? "Chưa cập nhật" : authorDto.Organization,
                    string.IsNullOrWhiteSpace(authorDto.Country) ? "Vietnam" : authorDto.Country,
                    authorDto.IsCorresponding || i == 0,
                    i + 1));
            }
        }
        else
        {
            paper.Authors.Add(new PaperAuthor(
                paper.Id,
                submitter.FullName,
                submitter.Email,
                submitter.Organization,
                submitter.Country,
                isCorresponding: true,
                displayOrder: 1));
        }

        if (dto.DocumentId.HasValue && dto.DocumentId.Value != Guid.Empty)
        {
            paper.Versions.Add(new PaperVersion(
                paper.Id,
                1,
                dto.DocumentId.Value,
                string.IsNullOrWhiteSpace(dto.FileName) ? $"{code}.pdf" : dto.FileName,
                dto.FileSize.GetValueOrDefault(0),
                dto.SubmissionNotes,
                currentUserId));
        }

        _db.Papers.Add(paper);
        _db.PaperStatusHistories.Add(new PaperStatusHistory(
            paper.Id,
            initialStatus,
            initialStatus,
            currentUserId,
            dto.SaveAsDraft ? "Tạo bài báo nháp." : "Nộp bài báo mới."));
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Create,
            "Paper",
            paper.Id.ToString(),
            paper.ConferenceId,
            dto.SaveAsDraft
                ? $"Lưu nháp bài báo {paper.Code}: {paper.Title}"
                : $"Nộp bài báo {paper.Code}: {paper.Title}",
            ct);

        return await GetPaperByIdAsync(paper.Id, ct);
    }

    public async Task<PaperDto> SubmitDraftPaperAsync(Guid id, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var paper = await _db.Papers
            .Include(p => p.Conference)
                .ThenInclude(c => c.Deadlines)
            .Include(p => p.Authors)
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy bài báo.", statusCode: 404);

        if (!isAdmin && paper.SubmittedByUserId != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền nộp bài báo này.", "FORBIDDEN", 403);

        if (paper.Status != PaperStatus.Draft)
            throw new UserFriendlyException("Chỉ có thể nộp bài báo đang ở trạng thái Nháp (Draft).", "INVALID_PAPER_STATUS", 400);

        if (paper.Conference.Status != ConferenceStatus.OpenForSubmission)
            throw new UserFriendlyException("Hội thảo hiện không mở cổng nhận bài báo.", "CONFERENCE_NOT_OPEN", 400);

        var submissionDeadlines = paper.Conference.Deadlines
            .Where(d => d.Type is DeadlineType.FullPaperSubmission or DeadlineType.AbstractSubmission)
            .ToList();

        if (submissionDeadlines.Count > 0 &&
            submissionDeadlines.Max(d => d.DueDate) < DateTime.UtcNow)
        {
            throw new UserFriendlyException("Đã quá hạn nộp bài cho hội thảo này.", "SUBMISSION_DEADLINE_PASSED", 400);
        }

        if (paper.Authors.Count == 0)
            throw new UserFriendlyException("Mỗi bài báo phải có ít nhất một tác giả.");

        var previousStatus = paper.Status;
        paper.Submit(currentUserId);
        _db.PaperStatusHistories.Add(new PaperStatusHistory(
            paper.Id,
            previousStatus,
            PaperStatus.Submitted,
            currentUserId,
            "Nộp chính thức từ bài báo nháp."));

        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.StatusChange,
            "Paper",
            paper.Id.ToString(),
            paper.ConferenceId,
            $"Nộp chính thức bài báo nháp {paper.Code}",
            ct);

        return await GetPaperByIdAsync(paper.Id, ct);
    }

    public async Task<PaperDto> UpdatePaperAsync(Guid id, UpdatePaperDto dto, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var paper = await _db.Papers
            .Include(p => p.Conference)
                .ThenInclude(c => c.Topics)
            .Include(p => p.Conference)
                .ThenInclude(c => c.Deadlines)
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy bài báo.", statusCode: 404);

        if (!isAdmin && paper.SubmittedByUserId != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền chỉnh sửa bài báo này.", "FORBIDDEN", 403);

        if (paper.Conference.Status is ConferenceStatus.Completed or ConferenceStatus.Archived)
        {
            throw new UserFriendlyException(
                "Hội thảo đã hoàn tất hoặc lưu trữ, không thể chỉnh sửa bài báo.",
                "CONFERENCE_CLOSED",
                400);
        }

        if (!isAdmin && paper.Status is not (PaperStatus.Draft or PaperStatus.Submitted or PaperStatus.RevisionRequired))
        {
            throw new UserFriendlyException(
                "Chỉ có thể chỉnh sửa bài báo khi ở trạng thái Nháp, Mới nộp hoặc Cần chỉnh sửa.",
                "PAPER_LOCKED",
                400);
        }

        if (!isAdmin && paper.Status == PaperStatus.Submitted)
        {
            var submissionDeadlines = paper.Conference.Deadlines
                .Where(d => d.Type is DeadlineType.FullPaperSubmission or DeadlineType.AbstractSubmission)
                .ToList();

            if (submissionDeadlines.Count > 0 && submissionDeadlines.Max(d => d.DueDate) < DateTime.UtcNow)
            {
                throw new UserFriendlyException(
                    "Đã quá hạn nộp bài, không thể chỉnh sửa nội dung bài báo.",
                    "SUBMISSION_DEADLINE_PASSED",
                    400);
            }
        }

        if (string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.Abstract))
            throw new UserFriendlyException("Tiêu đề và tóm tắt bài báo không được để trống.");

        if (dto.PrimaryTopicId.HasValue &&
            paper.Conference.Topics.All(t => t.Id != dto.PrimaryTopicId.Value))
        {
            throw new UserFriendlyException("Chủ đề được chọn không thuộc hội thảo này.");
        }

        paper.UpdateDetails(dto.Title, dto.Abstract, dto.PrimaryTopicId, dto.Keywords, currentUserId);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Update,
            "Paper",
            paper.Id.ToString(),
            paper.ConferenceId,
            $"Cập nhật thông tin bài báo {paper.Code}",
            ct);

        return await GetPaperByIdAsync(paper.Id, ct);
    }

    public async Task<PaperDto> AddPaperVersionAsync(Guid id, AddPaperVersionDto dto, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var paper = await _db.Papers
            .Include(p => p.Conference)
                .ThenInclude(c => c.Deadlines)
            .Include(p => p.Versions)
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy bài báo.", statusCode: 404);

        if (!isAdmin && paper.SubmittedByUserId != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền tải phiên bản cho bài báo này.", "FORBIDDEN", 403);

        if (paper.Conference.Status is ConferenceStatus.Completed or ConferenceStatus.Archived)
        {
            throw new UserFriendlyException(
                "Hội thảo đã hoàn tất hoặc lưu trữ, không thể tải lên phiên bản mới.",
                "CONFERENCE_CLOSED",
                400);
        }

        if (paper.Status is PaperStatus.Rejected or PaperStatus.Withdrawn)
        {
            throw new UserFriendlyException(
                "Không thể thêm phiên bản cho bài báo đã bị từ chối hoặc đã rút.",
                "PAPER_LOCKED",
                400);
        }

        if (paper.Status == PaperStatus.UnderReview)
        {
            throw new UserFriendlyException(
                "Bài báo đang trong quá trình phản biện, không thể tải lên phiên bản mới.",
                "PAPER_UNDER_REVIEW",
                400);
        }

        if (paper.Status is not (PaperStatus.Draft or PaperStatus.Submitted or PaperStatus.RevisionRequired or PaperStatus.Accepted))
        {
            throw new UserFriendlyException(
                "Chỉ có thể tải phiên bản mới khi bài báo ở trạng thái Nháp, Mới nộp, Cần chỉnh sửa hoặc Đã chấp nhận (Camera-Ready).",
                "PAPER_VERSION_LOCKED",
                400);
        }

        var nowUtc = DateTime.UtcNow;
        if (paper.Status == PaperStatus.Submitted)
        {
            var submissionDeadlines = paper.Conference.Deadlines
                .Where(d => d.Type is DeadlineType.FullPaperSubmission or DeadlineType.AbstractSubmission)
                .ToList();

            if (submissionDeadlines.Count > 0 && submissionDeadlines.Max(d => d.DueDate) < nowUtc)
            {
                throw new UserFriendlyException(
                    "Đã quá hạn nộp bài cho hội thảo này.",
                    "SUBMISSION_DEADLINE_PASSED",
                    400);
            }
        }
        else if (paper.Status == PaperStatus.Accepted)
        {
            var cameraReadyDeadlines = paper.Conference.Deadlines
                .Where(d => d.Type == DeadlineType.CameraReady)
                .ToList();

            if (cameraReadyDeadlines.Count > 0 && cameraReadyDeadlines.Max(d => d.DueDate) < nowUtc)
            {
                throw new UserFriendlyException(
                    "Đã quá hạn nộp bản hoàn chỉnh kỷ yếu (Camera-Ready).",
                    "CAMERA_READY_DEADLINE_PASSED",
                    400);
            }
        }

        if (dto.DocumentId == Guid.Empty)
            throw new UserFriendlyException("DocumentId không hợp lệ.");

        var nextVersion = paper.Versions.Count == 0
            ? 1
            : paper.Versions.Max(v => v.VersionNumber) + 1;

        var version = new PaperVersion(
            paper.Id,
            nextVersion,
            dto.DocumentId,
            string.IsNullOrWhiteSpace(dto.FileName) ? $"{paper.Code}_v{nextVersion}.pdf" : dto.FileName,
            dto.FileSize,
            dto.SubmissionNotes,
            currentUserId);

        _db.PaperVersions.Add(version);
        paper.AttachDocument(dto.DocumentId, currentUserId);

        if (paper.Status == PaperStatus.RevisionRequired)
        {
            _db.PaperStatusHistories.Add(new PaperStatusHistory(
                paper.Id,
                paper.Status,
                paper.Status,
                currentUserId,
                $"Tác giả nộp bản chỉnh sửa v{nextVersion}."));
        }

        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Update,
            "PaperVersion",
            version.Id.ToString(),
            paper.ConferenceId,
            $"Nộp phiên bản v{nextVersion} cho bài báo {paper.Code}",
            ct);

        return await GetPaperByIdAsync(paper.Id, ct);
    }

    public async Task<PaperDto> WithdrawPaperAsync(Guid id, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var paper = await _db.Papers
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy bài báo.", statusCode: 404);

        if (!isAdmin && paper.SubmittedByUserId != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền rút bài báo này.", "FORBIDDEN", 403);

        if (!Paper.IsValidTransition(paper.Status, PaperStatus.Withdrawn))
            throw new UserFriendlyException("Không thể rút bài báo ở trạng thái hiện tại.");

        var previousStatus = paper.Status;
        paper.ChangeStatus(PaperStatus.Withdrawn, currentUserId);
        _db.PaperStatusHistories.Add(new PaperStatusHistory(
            paper.Id,
            previousStatus,
            PaperStatus.Withdrawn,
            currentUserId,
            "Tác giả rút bài báo."));
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.StatusChange,
            "Paper",
            paper.Id.ToString(),
            paper.ConferenceId,
            $"Rút bài báo {paper.Code}",
            ct);

        return await GetPaperByIdAsync(paper.Id, ct);
    }

    public async Task<PaperDto> UpdateAiAnalysisAsync(Guid id, UpdatePaperAiDto dto, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var paper = await _db.Papers
            .Include(p => p.Conference)
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy bài báo.", statusCode: 404);

        var isConferenceOrganizer = _currentUserService.IsInRole(RoleNames.Organizer) &&
                                    paper.Conference.CreatedBy == currentUserId;

        if (!isAdmin && !isConferenceOrganizer && paper.SubmittedByUserId != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền cập nhật kết quả AI cho bài báo này.", "FORBIDDEN", 403);

        paper.SetAiAnalysisResult(
            dto.AiSummary,
            dto.AiConfidence,
            dto.PlagiarismRate,
            dto.PlagiarismStatus,
            currentUserId);

        await _db.SaveChangesAsync(ct);

        return await GetPaperByIdAsync(paper.Id, ct);
    }

    public async Task<PaperDto> MakeDecisionAsync(Guid id, MakeDecisionDto dto, CancellationToken ct = default)
    {
        const int minRequiredSubmittedReviews = 2;

        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var paper = await _db.Papers
            .Include(p => p.Conference)
            .Include(p => p.ReviewAssignments)
                .ThenInclude(ra => ra.Review)
            .Include(p => p.Decisions)
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy bài báo.", statusCode: 404);

        if (!isAdmin && paper.Conference.CreatedBy != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền ra quyết định cho bài báo thuộc hội thảo này.", "FORBIDDEN", 403);

        if (paper.Status == PaperStatus.Withdrawn)
            throw new UserFriendlyException("Không thể ra quyết định cho bài báo đã rút.");

        var submittedReviewsCount = paper.ReviewAssignments.Count(ra =>
            ra.Review != null && ra.Review.Status == ReviewStatus.Submitted);

        if (submittedReviewsCount < minRequiredSubmittedReviews &&
            string.IsNullOrWhiteSpace(dto.ExceptionReason))
        {
            throw new UserFriendlyException(
                $"Bài báo cần tối thiểu {minRequiredSubmittedReviews} phản biện chính thức trước khi ra quyết định (hiện có {submittedReviewsCount}). Nếu là trường hợp ngoại lệ, vui lòng cung cấp ExceptionReason.",
                "INSUFFICIENT_REVIEWS",
                400);
        }

        var internalNotes = dto.InternalNotes;
        if (!string.IsNullOrWhiteSpace(dto.ExceptionReason))
        {
            var reasonNote = $"[Lý do ngoại lệ]: {dto.ExceptionReason.Trim()}";
            internalNotes = string.IsNullOrWhiteSpace(internalNotes)
                ? reasonNote
                : $"{internalNotes.Trim()}\n{reasonNote}";
        }

        var decision = new Decision(
            paper.Id,
            dto.DecisionType,
            currentUserId,
            dto.CommentsToAuthor,
            internalNotes);

        _db.Decisions.Add(decision);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.StatusChange,
            "Decision",
            decision.Id.ToString(),
            paper.ConferenceId,
            $"Lưu quyết định (chưa công bố) {dto.DecisionType} cho bài báo {paper.Code}",
            ct);

        return await GetPaperByIdAsync(paper.Id, ct);
    }

    public async Task<PaperDto> PublishDecisionAsync(Guid id, CancellationToken ct = default)
    {
        var currentUserId = GetCurrentUserId();
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var paper = await _db.Papers
            .Include(p => p.Conference)
            .Include(p => p.Decisions)
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy bài báo.", statusCode: 404);

        if (!isAdmin && paper.Conference.CreatedBy != currentUserId)
            throw new UserFriendlyException("Bạn không có quyền công bố quyết định cho bài báo thuộc hội thảo này.", "FORBIDDEN", 403);

        if (paper.Status == PaperStatus.Withdrawn)
            throw new UserFriendlyException("Không thể công bố quyết định cho bài báo đã rút.");

        var latestDecision = paper.Decisions
            .OrderByDescending(d => d.DecisionDate)
            .FirstOrDefault()
            ?? throw new UserFriendlyException("Bài báo chưa có quyết định để công bố.", "DECISION_NOT_FOUND", 400);

        if (latestDecision.IsPublished)
            throw new UserFriendlyException("Quyết định của bài báo đã được công bố trước đó.", "DECISION_ALREADY_PUBLISHED", 400);

        latestDecision.Publish(currentUserId);

        var nextPaperStatus = latestDecision.DecisionType switch
        {
            DecisionType.Accept => PaperStatus.Accepted,
            DecisionType.MinorRevision or DecisionType.MajorRevision => PaperStatus.RevisionRequired,
            DecisionType.Reject => PaperStatus.Rejected,
            _ => paper.Status
        };

        if (!Paper.IsValidTransition(paper.Status, nextPaperStatus))
        {
            throw new UserFriendlyException(
                $"Không thể chuyển trạng thái bài báo từ {paper.Status} sang {nextPaperStatus}.",
                "INVALID_PAPER_TRANSITION",
                400);
        }

        var previousStatus = paper.Status;
        paper.ChangeStatus(nextPaperStatus, currentUserId);
        _db.PaperStatusHistories.Add(new PaperStatusHistory(
            paper.Id,
            previousStatus,
            nextPaperStatus,
            currentUserId,
            $"Công bố quyết định {latestDecision.DecisionType}."));
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.StatusChange,
            "Decision",
            latestDecision.Id.ToString(),
            paper.ConferenceId,
            $"Công bố quyết định {latestDecision.DecisionType} cho bài báo {paper.Code}",
            ct);

        return await GetPaperByIdAsync(paper.Id, ct);
    }

    private IQueryable<Paper> BuildPaperIncludeQuery() =>
        _db.Papers
            .Include(p => p.Conference)
                .ThenInclude(c => c.Deadlines)
            .Include(p => p.PrimaryTopic)
            .Include(p => p.Authors)
            .Include(p => p.Versions)
            .Include(p => p.ReviewAssignments)
                .ThenInclude(ra => ra.Review)
            .Include(p => p.Decisions)
            .Include(p => p.StatusHistories);

    private void EnsureCanViewPaper(Paper paper, Guid currentUserId, bool isAdmin)
    {
        if (isAdmin) return;

        var isOrganizerOwner = _currentUserService.IsInRole(RoleNames.Organizer) &&
                               paper.Conference.CreatedBy == currentUserId;
        var isSubmitter = paper.SubmittedByUserId == currentUserId;
        var isAssignedReviewer = _currentUserService.IsInRole(RoleNames.Reviewer) &&
                                 paper.ReviewAssignments.Any(ra =>
                                     ra.ReviewerId == currentUserId &&
                                     ra.Status != ReviewAssignmentStatus.Declined);

        if (!isOrganizerOwner && !isSubmitter && !isAssignedReviewer)
            throw new UserFriendlyException("Bạn không có quyền xem bài báo này.", "FORBIDDEN", 403);
    }

    private async Task<Dictionary<Guid, string>> LoadReviewerNamesAsync(
        IEnumerable<Paper> papers,
        CancellationToken ct)
    {
        var reviewerIds = papers
            .SelectMany(p => p.ReviewAssignments)
            .Select(ra => ra.ReviewerId)
            .Distinct()
            .ToList();

        if (reviewerIds.Count == 0)
            return new Dictionary<Guid, string>();

        return await _db.Users
            .Where(u => reviewerIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
    }

    private PaperDto MapToPaperDto(
        Paper paper,
        Guid currentUserId,
        bool isAdmin,
        IReadOnlyDictionary<Guid, string> reviewerNames)
    {
        var isManager = isAdmin ||
                        (_currentUserService.IsInRole(RoleNames.Organizer) &&
                         paper.Conference.CreatedBy == currentUserId);
        var isSubmitter = paper.SubmittedByUserId == currentUserId;

        // Double-blind: Reviewer không phải manager/owner sẽ không thấy danh sách tác giả.
        var authors = (isManager || isSubmitter)
            ? paper.Authors
                .OrderBy(a => a.DisplayOrder)
                .Select(a => new PaperAuthorDto
                {
                    Id = a.Id,
                    FullName = a.FullName,
                    Email = a.Email,
                    Organization = a.Organization,
                    Country = a.Country,
                    IsCorresponding = a.IsCorresponding,
                    DisplayOrder = a.DisplayOrder
                })
                .ToList()
            : new List<PaperAuthorDto>();

        var visibleAssignments = isManager
            ? paper.ReviewAssignments.ToList()
            : isSubmitter
                ? paper.ReviewAssignments
                    .Where(ra => ra.Review != null && ra.Review.Status == ReviewStatus.Submitted)
                    .ToList()
                : paper.ReviewAssignments.Where(ra => ra.ReviewerId == currentUserId).ToList();

        var reviews = visibleAssignments
            .Select((ra, index) => new PaperReviewSummaryDto
            {
                AssignmentId = ra.Id,
                ReviewerDisplayName = isManager
                    ? reviewerNames.GetValueOrDefault(ra.ReviewerId, "Phản biện viên")
                    : $"Phản biện viên #{index + 1}",
                Status = ra.Status,
                DueDate = ra.DueDate,
                Score = ra.Review?.Score,
                Recommendation = ra.Review?.Recommendation,
                EvaluationSummary = ra.Review?.EvaluationSummary,
                Strengths = ra.Review?.Strengths,
                Weaknesses = ra.Review?.Weaknesses,
                DetailedComments = ra.Review?.DetailedComments,
                ConfidentialCommentsToChair = isManager ? ra.Review?.ConfidentialCommentsToChair : null
            })
            .ToList();

        var decisions = (isManager || isSubmitter)
            ? paper.Decisions
                .Where(d => isManager || d.IsPublished)
                .OrderByDescending(d => d.DecisionDate)
                .Select(d => new PaperDecisionDto
                {
                    Id = d.Id,
                    DecisionType = d.DecisionType,
                    DecisionDate = d.DecisionDate,
                    CommentsToAuthor = d.CommentsToAuthor,
                    InternalNotes = isManager ? d.InternalNotes : null,
                    IsPublished = d.IsPublished,
                    PublishedAt = d.PublishedAt
                })
                .ToList()
            : new List<PaperDecisionDto>();

        var submissionDeadline = paper.Conference.Deadlines
            .Where(d => d.Type is DeadlineType.FullPaperSubmission or DeadlineType.AbstractSubmission)
            .Select(d => (DateTime?)d.DueDate)
            .OrderByDescending(d => d)
            .FirstOrDefault();

        var reviewDeadline = paper.Conference.Deadlines
            .Where(d => d.Type == DeadlineType.ReviewDeadline)
            .Select(d => (DateTime?)d.DueDate)
            .OrderByDescending(d => d)
            .FirstOrDefault();

        var cameraReadyDeadline = paper.Conference.Deadlines
            .Where(d => d.Type == DeadlineType.CameraReady)
            .Select(d => (DateTime?)d.DueDate)
            .OrderByDescending(d => d)
            .FirstOrDefault();

        return new PaperDto
        {
            Id = paper.Id,
            ConferenceId = paper.ConferenceId,
            ConferenceCreatedBy = paper.Conference.CreatedBy ?? Guid.Empty,
            ConferenceStatus = paper.Conference.Status,
            CanManagePaper = isManager,
            ConferenceAcronym = paper.Conference.Acronym,
            ConferenceTitle = paper.Conference.Title,
            SubmissionDeadline = submissionDeadline,
            ReviewDeadline = reviewDeadline,
            CameraReadyDeadline = cameraReadyDeadline,
            Code = paper.Code,
            Title = paper.Title,
            Abstract = paper.Abstract,
            Keywords = paper.Keywords,
            PrimaryTopicId = paper.PrimaryTopicId,
            PrimaryTopicName = paper.PrimaryTopic?.Name,
            Status = paper.Status,
            SubmittedByUserId = isManager || isSubmitter ? paper.SubmittedByUserId : Guid.Empty,
            DocumentId = paper.DocumentId,
            PlagiarismRate = paper.PlagiarismRate,
            PlagiarismStatus = paper.PlagiarismStatus,
            AiSummary = paper.AiSummary,
            AiConfidence = paper.AiConfidence,
            CreatedAt = paper.CreatedAt,
            UpdatedAt = paper.UpdatedAt,
            Authors = authors.AsReadOnly(),
            Versions = paper.Versions
                .OrderByDescending(v => v.VersionNumber)
                .Select(v => new PaperVersionDto
                {
                    Id = v.Id,
                    VersionNumber = v.VersionNumber,
                    DocumentId = v.DocumentId,
                    FileName = (isManager || isSubmitter)
                        ? v.FileName
                        : $"{paper.Code}_v{v.VersionNumber}.pdf",
                    FileSize = v.FileSize,
                    SubmissionNotes = v.SubmissionNotes,
                    CreatedAt = v.CreatedAt
                })
                .ToList()
                .AsReadOnly(),
            Reviews = reviews.AsReadOnly(),
            Decisions = decisions.AsReadOnly(),
            StatusHistory = (isManager || isSubmitter)
                ? paper.StatusHistories
                    .OrderByDescending(h => h.ChangedAt)
                    .Select(h => new PaperStatusHistoryDto
                    {
                        Id = h.Id,
                        FromStatus = h.FromStatus,
                        ToStatus = h.ToStatus,
                        ChangedByUserId = h.ChangedByUserId,
                        ChangedAt = h.ChangedAt,
                        Note = h.Note
                    })
                    .ToList()
                    .AsReadOnly()
                : Array.Empty<PaperStatusHistoryDto>()
        };
    }

    private Guid GetCurrentUserId() =>
        _currentUserService.UserId
        ?? throw new UnauthorizedAccessException("Người dùng chưa đăng nhập.");
}
