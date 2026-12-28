using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.AuditLog;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Conferences;
using ConferenceAI.Core.Application.Audit.DTOs;
using ConferenceAI.Core.Application.Audit.Services;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Application.Conferences.DTOs;
using ConferenceAI.Core.Domain.Conferences;
using ConferenceAI.Core.Domain.Identity;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.Application.Conferences.Services;

public sealed class ConferenceService : IConferenceService
{
    private readonly IConferenceDbContext _db;
    private readonly ICurrentUserService _currentUserService;
    private readonly IAuditLogService _auditLogService;

    public ConferenceService(
        IConferenceDbContext db,
        ICurrentUserService currentUserService,
        IAuditLogService auditLogService)
    {
        _db = db;
        _currentUserService = currentUserService;
        _auditLogService = auditLogService;
    }

    // ─────────────────────────────────────────────────────────
    // Conference CRUD
    // ─────────────────────────────────────────────────────────

    public async Task<IReadOnlyList<ConferenceDto>> GetConferencesAsync(
        ConferenceStatus? status = null,
        string? search = null,
        CancellationToken ct = default)
    {
        var query = _db.Conferences
            .Include(c => c.Topics)
            .Include(c => c.Deadlines)
            .AsQueryable();

        if (status.HasValue)
        {
            query = query.Where(c => c.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var trimmedSearch = search.Trim().ToLower();
            query = query.Where(c =>
                c.Title.ToLower().Contains(trimmedSearch) ||
                c.Acronym.ToLower().Contains(trimmedSearch));
        }

        var conferences = await query
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync(ct);

        return conferences.Select(MapToConferenceDto).ToList().AsReadOnly();
    }

    public async Task<ConferenceDto> GetConferenceByIdAsync(
        Guid id,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .Include(c => c.Topics)
            .Include(c => c.Deadlines)
            .FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        return MapToConferenceDto(conference);
    }

    public async Task<ConferenceDto> CreateConferenceAsync(
        CreateConferenceDto dto,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
            throw new UserFriendlyException("Tên hội thảo không được để trống.");

        if (string.IsNullOrWhiteSpace(dto.Acronym))
            throw new UserFriendlyException("Tên viết tắt (Acronym) không được để trống.");

        var utcStart = ToUtc(dto.StartDate);
        var utcEnd = ToUtc(dto.EndDate);

        if (utcStart >= utcEnd)
        {
            throw new UserFriendlyException(
                "Thời gian bắt đầu hội thảo phải trước thời gian kết thúc.",
                "INVALID_CONFERENCE_DATES",
                400);
        }

        var normalizedAcronym = dto.Acronym.Trim().ToUpperInvariant();
        var existsAcronym = await _db.Conferences
            .AnyAsync(c => c.Acronym == normalizedAcronym, ct);

        if (existsAcronym)
        {
            throw new UserFriendlyException(
                $"Tên viết tắt (Acronym) '{dto.Acronym}' đã tồn tại trong hệ thống.",
                "DUPLICATE_ACRONYM",
                400);
        }

        var currentUserId = GetCurrentUserId();

        var conference = new Conference(
            dto.Title,
            dto.Acronym,
            dto.Description,
            utcStart,
            utcEnd,
            currentUserId,
            dto.Theme,
            dto.Location,
            dto.ReviewCriteria);

        _db.Conferences.Add(conference);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Create,
            "Conference",
            conference.Id.ToString(),
            conference.Id,
            $"Tạo hội thảo {conference.Acronym} - {conference.Title}",
            ct);

        return MapToConferenceDto(conference);
    }

    public async Task<ConferenceDto> UpdateConferenceAsync(
        Guid id,
        UpdateConferenceDto dto,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .Include(c => c.Topics)
            .Include(c => c.Deadlines)
            .FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        if (string.IsNullOrWhiteSpace(dto.Title))
            throw new UserFriendlyException("Tên hội thảo không được để trống.");

        if (string.IsNullOrWhiteSpace(dto.Acronym))
            throw new UserFriendlyException("Tên viết tắt (Acronym) không được để trống.");

        var utcStart = ToUtc(dto.StartDate);
        var utcEnd = ToUtc(dto.EndDate);

        if (utcStart >= utcEnd)
        {
            throw new UserFriendlyException(
                "Thời gian bắt đầu hội thảo phải trước thời gian kết thúc.",
                "INVALID_CONFERENCE_DATES",
                400);
        }

        var normalizedAcronym = dto.Acronym.Trim().ToUpperInvariant();
        var existsAcronym = await _db.Conferences
            .AnyAsync(c => c.Id != id && c.Acronym == normalizedAcronym, ct);

        if (existsAcronym)
        {
            throw new UserFriendlyException(
                $"Tên viết tắt (Acronym) '{dto.Acronym}' đã tồn tại trong hệ thống.",
                "DUPLICATE_ACRONYM",
                400);
        }

        var currentUserId = GetCurrentUserId();

        conference.Update(
            dto.Title,
            dto.Acronym,
            dto.Description,
            utcStart,
            utcEnd,
            dto.Theme,
            dto.Location,
            dto.ReviewCriteria,
            currentUserId);

        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Update,
            "Conference",
            conference.Id.ToString(),
            conference.Id,
            $"Cập nhật hội thảo {conference.Acronym}",
            ct);

        return MapToConferenceDto(conference);
    }

    public async Task DeleteConferenceAsync(
        Guid id,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        _db.Conferences.Remove(conference);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Delete,
            "Conference",
            id.ToString(),
            id,
            $"Xóa hội thảo {conference.Acronym}",
            ct);
    }

    public async Task<ConferenceDto> ChangeStatusAsync(
        Guid id,
        ConferenceStatus newStatus,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .Include(c => c.Topics)
            .Include(c => c.Deadlines)
            .FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        var currentUserId = GetCurrentUserId();

        try
        {
            conference.ChangeStatus(newStatus, currentUserId);
        }
        catch (InvalidOperationException ex)
        {
            throw new UserFriendlyException(
                ex.Message,
                "INVALID_STATUS_TRANSITION",
                400);
        }

        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.StatusChange,
            "Conference",
            id.ToString(),
            id,
            $"Chuyển trạng thái hội thảo sang {newStatus}",
            ct);

        return MapToConferenceDto(conference);
    }

    public async Task<ConferenceDto> UpdateReviewCriteriaAsync(
        Guid id,
        UpdateReviewCriteriaRequestDto dto,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .Include(c => c.Topics)
            .Include(c => c.Deadlines)
            .FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        var currentUserId = GetCurrentUserId();
        conference.UpdateReviewCriteria(dto.ReviewCriteria, currentUserId);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Update,
            "Conference",
            conference.Id.ToString(),
            conference.Id,
            $"Cập nhật tiêu chí phản biện cho hội thảo {conference.Acronym}",
            ct);

        return MapToConferenceDto(conference);
    }

    public async Task<ConferenceDto> ReopenSubmissionAsync(
        Guid id,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .Include(c => c.Topics)
            .Include(c => c.Deadlines)
            .FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        if (conference.Status != ConferenceStatus.SubmissionClosed)
        {
            throw new UserFriendlyException(
                $"Chỉ có thể mở lại nhận bài khi hội thảo đang ở trạng thái 'SubmissionClosed'. Trạng thái hiện tại: {conference.Status}.",
                "INVALID_STATUS_TRANSITION",
                400);
        }

        conference.ReopenSubmission(GetCurrentUserId());
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.StatusChange,
            "Conference",
            id.ToString(),
            id,
            "Mở lại nhận bài cho hội thảo",
            ct);

        return MapToConferenceDto(conference);
    }

    // ─────────────────────────────────────────────────────────
    // Topics
    // ─────────────────────────────────────────────────────────

    public async Task<IReadOnlyList<TopicDto>> GetTopicsAsync(
        Guid conferenceId,
        CancellationToken ct = default)
    {
        var topics = await _db.Topics
            .Where(t => t.ConferenceId == conferenceId)
            .OrderBy(t => t.Name)
            .ToListAsync(ct);

        return topics.Select(MapToTopicDto).ToList().AsReadOnly();
    }

    public async Task<TopicDto> CreateTopicAsync(
        Guid conferenceId,
        CreateTopicDto dto,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .FirstOrDefaultAsync(c => c.Id == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        if (string.IsNullOrWhiteSpace(dto.Name))
            throw new UserFriendlyException("Tên chủ đề không được để trống.");

        var normalizedName = dto.Name.Trim().ToLower();
        var duplicate = await _db.Topics
            .AnyAsync(t => t.ConferenceId == conferenceId && t.Name.ToLower() == normalizedName, ct);

        if (duplicate)
        {
            throw new UserFriendlyException(
                $"Chủ đề '{dto.Name}' đã tồn tại trong hội thảo này.",
                "DUPLICATE_TOPIC_NAME",
                400);
        }

        var currentUserId = GetCurrentUserId();
        var topic = new Topic(conferenceId, dto.Name, dto.Description, dto.Status, currentUserId);

        _db.Topics.Add(topic);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Create,
            "Topic",
            topic.Id.ToString(),
            conferenceId,
            $"Thêm chủ đề '{topic.Name}' vào hội thảo {conference.Acronym}",
            ct);

        return MapToTopicDto(topic);
    }

    public async Task<TopicDto> UpdateTopicAsync(
        Guid conferenceId,
        Guid topicId,
        UpdateTopicDto dto,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .FirstOrDefaultAsync(c => c.Id == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        var topic = await _db.Topics
            .FirstOrDefaultAsync(t => t.Id == topicId && t.ConferenceId == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy chủ đề.", statusCode: 404);

        if (string.IsNullOrWhiteSpace(dto.Name))
            throw new UserFriendlyException("Tên chủ đề không được để trống.");

        var normalizedName = dto.Name.Trim().ToLower();
        var duplicate = await _db.Topics
            .AnyAsync(t => t.ConferenceId == conferenceId && t.Id != topicId && t.Name.ToLower() == normalizedName, ct);

        if (duplicate)
        {
            throw new UserFriendlyException(
                $"Chủ đề '{dto.Name}' đã tồn tại trong hội thảo này.",
                "DUPLICATE_TOPIC_NAME",
                400);
        }

        var currentUserId = GetCurrentUserId();
        topic.Update(dto.Name, dto.Description, dto.Status, currentUserId);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Update,
            "Topic",
            topic.Id.ToString(),
            conferenceId,
            $"Cập nhật chủ đề '{topic.Name}' trong hội thảo {conference.Acronym}",
            ct);

        return MapToTopicDto(topic);
    }

    public async Task DeleteTopicAsync(
        Guid conferenceId,
        Guid topicId,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .FirstOrDefaultAsync(c => c.Id == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        var topic = await _db.Topics
            .FirstOrDefaultAsync(t => t.Id == topicId && t.ConferenceId == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy chủ đề.", statusCode: 404);

        _db.Topics.Remove(topic);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Delete,
            "Topic",
            topic.Id.ToString(),
            conferenceId,
            $"Xóa chủ đề '{topic.Name}' khỏi hội thảo {conference.Acronym}",
            ct);
    }

    public async Task<TopicDto> ChangeTopicStatusAsync(
        Guid conferenceId,
        Guid topicId,
        TopicStatus newStatus,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .FirstOrDefaultAsync(c => c.Id == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        var topic = await _db.Topics
            .FirstOrDefaultAsync(t => t.Id == topicId && t.ConferenceId == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy chủ đề.", statusCode: 404);

        var currentUserId = GetCurrentUserId();
        if (newStatus == TopicStatus.Active)
            topic.Activate(currentUserId);
        else
            topic.Deactivate(currentUserId);

        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.StatusChange,
            "Topic",
            topic.Id.ToString(),
            conferenceId,
            $"Chuyển trạng thái chủ đề '{topic.Name}' sang {newStatus}",
            ct);

        return MapToTopicDto(topic);
    }

    public Task<TopicDto> ActivateTopicAsync(
        Guid conferenceId,
        Guid topicId,
        CancellationToken ct = default) =>
        ChangeTopicStatusAsync(conferenceId, topicId, TopicStatus.Active, ct);

    public Task<TopicDto> DeactivateTopicAsync(
        Guid conferenceId,
        Guid topicId,
        CancellationToken ct = default) =>
        ChangeTopicStatusAsync(conferenceId, topicId, TopicStatus.Inactive, ct);

    // ─────────────────────────────────────────────────────────
    // Deadlines
    // ─────────────────────────────────────────────────────────

    public async Task<IReadOnlyList<DeadlineDto>> GetDeadlinesAsync(
        Guid conferenceId,
        CancellationToken ct = default)
    {
        var deadlines = await _db.Deadlines
            .Where(d => d.ConferenceId == conferenceId)
            .OrderBy(d => d.DueDate)
            .ToListAsync(ct);

        return deadlines.Select(MapToDeadlineDto).ToList().AsReadOnly();
    }

    public async Task<DeadlineDto> CreateDeadlineAsync(
        Guid conferenceId,
        CreateDeadlineDto dto,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .FirstOrDefaultAsync(c => c.Id == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        if (string.IsNullOrWhiteSpace(dto.Name))
            throw new UserFriendlyException("Tên mốc thời hạn không được để trống.");

        var currentUserId = GetCurrentUserId();
        var deadline = new Deadline(
            conferenceId,
            dto.Type,
            dto.Name,
            dto.DueDate,
            dto.Description,
            currentUserId);

        _db.Deadlines.Add(deadline);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Create,
            "Deadline",
            deadline.Id.ToString(),
            conferenceId,
            $"Thêm mốc thời hạn '{deadline.Name}' vào hội thảo {conference.Acronym}",
            ct);

        return MapToDeadlineDto(deadline);
    }

    public async Task<DeadlineDto> UpdateDeadlineAsync(
        Guid conferenceId,
        Guid deadlineId,
        UpdateDeadlineDto dto,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .FirstOrDefaultAsync(c => c.Id == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        var deadline = await _db.Deadlines
            .FirstOrDefaultAsync(d => d.Id == deadlineId && d.ConferenceId == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy mốc thời hạn.", statusCode: 404);

        if (string.IsNullOrWhiteSpace(dto.Name))
            throw new UserFriendlyException("Tên mốc thời hạn không được để trống.");

        var currentUserId = GetCurrentUserId();
        deadline.Update(dto.Name, dto.DueDate, dto.Type, dto.Description, currentUserId);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Update,
            "Deadline",
            deadline.Id.ToString(),
            conferenceId,
            $"Cập nhật mốc thời hạn '{deadline.Name}' trong hội thảo {conference.Acronym}",
            ct);

        return MapToDeadlineDto(deadline);
    }

    public async Task DeleteDeadlineAsync(
        Guid conferenceId,
        Guid deadlineId,
        CancellationToken ct = default)
    {
        var conference = await _db.Conferences
            .FirstOrDefaultAsync(c => c.Id == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

        EnsureCanManageConference(conference);

        var deadline = await _db.Deadlines
            .FirstOrDefaultAsync(d => d.Id == deadlineId && d.ConferenceId == conferenceId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy mốc thời hạn.", statusCode: 404);

        _db.Deadlines.Remove(deadline);
        await _db.SaveChangesAsync(ct);

        await _auditLogService.LogAsync(
            AuditAction.Delete,
            "Deadline",
            deadline.Id.ToString(),
            conferenceId,
            $"Xóa mốc thời hạn '{deadline.Name}' khỏi hội thảo {conference.Acronym}",
            ct);
    }

    public async Task<DashboardSummaryDto> GetDashboardSummaryAsync(
        CancellationToken ct = default)
    {
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var totalUsers = await _db.Users.CountAsync(ct);
        var totalAuthors = await _db.UserRoles
            .Where(ur => ur.Role.Name == RoleNames.Author)
            .Select(ur => ur.UserId)
            .Distinct()
            .CountAsync(ct);
        var totalReviewers = await _db.UserRoles
            .Where(ur => ur.Role.Name == RoleNames.Reviewer)
            .Select(ur => ur.UserId)
            .Distinct()
            .CountAsync(ct);
        var pendingReviewerRequests = await _db.ReviewerRequests
            .CountAsync(r => r.Status == ReviewerRequestStatus.Pending, ct);

        var confQuery = _db.Conferences.AsQueryable();
        var topicQuery = _db.Topics.AsQueryable();
        var auditQuery = _db.AuditLogs.AsQueryable();

        if (!isAdmin)
        {
            var currentUserId = GetCurrentUserId();
            confQuery = confQuery.Where(c => c.CreatedBy == currentUserId);

            var ownedConferenceIds = await confQuery
                .Select(c => c.Id)
                .ToListAsync(ct);

            topicQuery = topicQuery.Where(t => ownedConferenceIds.Contains(t.ConferenceId));
            auditQuery = auditQuery.Where(a =>
                a.ConferenceId.HasValue && ownedConferenceIds.Contains(a.ConferenceId.Value));
        }

        var totalConferences = await confQuery.CountAsync(ct);
        var openConferences = await confQuery
            .CountAsync(c => c.Status == ConferenceStatus.OpenForSubmission, ct);
        var underReviewConferences = await confQuery
            .CountAsync(c => c.Status == ConferenceStatus.UnderReview, ct);
        var completedConferences = await confQuery
            .CountAsync(c => c.Status == ConferenceStatus.Completed, ct);
        var totalTopics = await topicQuery.CountAsync(ct);

        var recentAuditLogs = await auditQuery
            .OrderByDescending(a => a.CreatedAt)
            .Take(10)
            .Select(a => new AuditLogDto
            {
                Id = a.Id,
                ActorUserId = a.ActorUserId,
                ActorEmail = a.ActorEmail,
                Action = a.Action,
                EntityName = a.EntityName,
                EntityId = a.EntityId,
                ConferenceId = a.ConferenceId,
                Details = a.Details,
                CreatedAt = a.CreatedAt
            })
            .ToListAsync(ct);

        return new DashboardSummaryDto
        {
            TotalUsers = totalUsers,
            TotalAuthors = totalAuthors,
            TotalReviewers = totalReviewers,
            PendingReviewerRequests = pendingReviewerRequests,
            TotalConferences = totalConferences,
            OpenConferences = openConferences,
            UnderReviewConferences = underReviewConferences,
            CompletedConferences = completedConferences,
            TotalTopics = totalTopics,
            RecentAuditLogs = recentAuditLogs
        };
    }

    // ─────────────────────────────────────────────────────────
    // Private Helpers
    // ─────────────────────────────────────────────────────────

    private Guid GetCurrentUserId()
    {
        return _currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Người dùng chưa đăng nhập.");
    }

    private void EnsureCanManageConference(Conference conference)
    {
        if (_currentUserService.IsInRole(RoleNames.Administrator))
            return;

        var currentUserId = GetCurrentUserId();
        if (conference.CreatedBy != currentUserId)
        {
            throw new UserFriendlyException(
                "Bạn không có quyền thao tác trên hội thảo này.",
                "FORBIDDEN",
                403);
        }
    }

    private static ConferenceDto MapToConferenceDto(Conference conference)
    {
        return new ConferenceDto
        {
            Id = conference.Id,
            Title = conference.Title,
            Acronym = conference.Acronym,
            Description = conference.Description,
            Theme = conference.Theme,
            StartDate = conference.StartDate,
            EndDate = conference.EndDate,
            Location = conference.Location,
            ReviewCriteria = conference.ReviewCriteria,
            Status = conference.Status,
            CreatedBy = conference.CreatedBy,
            CreatedAt = conference.CreatedAt,
            Topics = conference.Topics?.Select(MapToTopicDto).ToList().AsReadOnly()
                ?? (IReadOnlyList<TopicDto>)Array.Empty<TopicDto>(),
            Deadlines = conference.Deadlines?.Select(MapToDeadlineDto).ToList().AsReadOnly()
                ?? (IReadOnlyList<DeadlineDto>)Array.Empty<DeadlineDto>()
        };
    }

    private static TopicDto MapToTopicDto(Topic topic)
    {
        return new TopicDto
        {
            Id = topic.Id,
            ConferenceId = topic.ConferenceId,
            Name = topic.Name,
            Description = topic.Description,
            Status = topic.Status,
            CreatedAt = topic.CreatedAt
        };
    }

    private static DeadlineDto MapToDeadlineDto(Deadline deadline)
    {
        return new DeadlineDto
        {
            Id = deadline.Id,
            ConferenceId = deadline.ConferenceId,
            Type = deadline.Type,
            Name = deadline.Name,
            DueDate = deadline.DueDate,
            Description = deadline.Description,
            CreatedAt = deadline.CreatedAt
        };
    }

    private static DateTime ToUtc(DateTime dt)
    {
        return dt.Kind switch
        {
            DateTimeKind.Utc => dt,
            DateTimeKind.Local => dt.ToUniversalTime(),
            _ => DateTime.SpecifyKind(dt, DateTimeKind.Utc)
        };
    }
}