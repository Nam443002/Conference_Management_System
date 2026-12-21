using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Audit.DTOs;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Domain.Audit;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.Application.Audit.Services;

public class AuditLogService : IAuditLogService
{
    private readonly IConferenceDbContext _db;
    private readonly ICurrentUserService _currentUserService;

    public AuditLogService(
        IConferenceDbContext db,
        ICurrentUserService currentUserService)
    {
        _db = db;
        _currentUserService = currentUserService;
    }

    public async Task LogAsync(
        string action,
        string entityName,
        string? entityId = null,
        Guid? conferenceId = null,
        string? details = null,
        CancellationToken ct = default)
    {
        var userId = _currentUserService.UserId;
        var userEmail = _currentUserService.Email;

        var auditLog = new AuditLog(
            userId,
            userEmail,
            action,
            entityName,
            entityId,
            conferenceId,
            details);

        _db.AuditLogs.Add(auditLog);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<AuditLogDto>> GetLogsAsync(
        string? entityName = null,
        string? action = null,
        CancellationToken ct = default)
    {
        var query = _db.AuditLogs.AsQueryable();

        if (!string.IsNullOrWhiteSpace(entityName))
        {
            var trimmedEntity = entityName.Trim();
            query = query.Where(x => x.EntityName == trimmedEntity);
        }

        if (!string.IsNullOrWhiteSpace(action))
        {
            var trimmedAction = action.Trim();
            query = query.Where(x => x.Action == trimmedAction);
        }

        var logs = await query
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(ct);

        return logs.Select(MapToAuditLogDto).ToList().AsReadOnly();
    }

    public async Task<IReadOnlyList<AuditLogDto>> GetLogsByConferenceAsync(
        Guid conferenceId,
        CancellationToken ct = default)
    {
        if (!_currentUserService.IsInRole(RoleNames.Administrator))
        {
            var currentUserId = _currentUserService.UserId
                ?? throw new UnauthorizedAccessException("Người dùng chưa đăng nhập.");

            var conference = await _db.Conferences
                .FirstOrDefaultAsync(c => c.Id == conferenceId, ct)
                ?? throw new UserFriendlyException("Không tìm thấy hội thảo.", statusCode: 404);

            if (conference.CreatedBy != currentUserId)
            {
                throw new UserFriendlyException(
                    "Bạn không có quyền xem nhật ký của hội thảo này.",
                    "FORBIDDEN",
                    403);
            }
        }

        var logs = await _db.AuditLogs
            .Where(x => x.ConferenceId == conferenceId)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(ct);

        return logs.Select(MapToAuditLogDto).ToList().AsReadOnly();
    }

    private static AuditLogDto MapToAuditLogDto(AuditLog x)
    {
        return new AuditLogDto
        {
            Id = x.Id,
            ActorUserId = x.ActorUserId,
            ActorEmail = x.ActorEmail,
            Action = x.Action,
            EntityName = x.EntityName,
            EntityId = x.EntityId,
            ConferenceId = x.ConferenceId,
            Details = x.Details,
            CreatedAt = x.CreatedAt
        };
    }
}
