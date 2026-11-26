using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Audit.Services;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Route("api/audit-logs")]
public class AuditLogsController : ApiControllerBase
{
    private readonly IAuditLogService _auditLogService;

    public AuditLogsController(IAuditLogService auditLogService)
    {
        _auditLogService = auditLogService;
    }

    /// <summary>
    /// UC-02 / Quản trị: Lấy toàn bộ danh sách nhật ký kiểm toán (Administrator).
    /// </summary>
    [Authorize(Roles = RoleNames.Administrator)]
    [HttpGet]
    public async Task<IActionResult> GetAuditLogs(
        [FromQuery] string? entityName,
        [FromQuery] string? action,
        CancellationToken cancellationToken)
    {
        var result = await _auditLogService.GetLogsAsync(entityName, action, cancellationToken);
        return Success(result);
    }

    /// <summary>
    /// UC-02: Lấy danh sách nhật ký kiểm toán thuộc hội thảo cụ thể (Organizer / Administrator).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Administrator},{RoleNames.Organizer}")]
    [HttpGet("conferences/{conferenceId:guid}")]
    public async Task<IActionResult> GetConferenceAuditLogs(
        Guid conferenceId,
        CancellationToken cancellationToken)
    {
        var result = await _auditLogService.GetLogsByConferenceAsync(conferenceId, cancellationToken);
        return Success(result);
    }
}
