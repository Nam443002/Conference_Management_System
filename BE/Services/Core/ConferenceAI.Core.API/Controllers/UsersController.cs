using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Identity.DTOs;
using ConferenceAI.Core.Application.Identity.Services;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Route("api/users")]
public class UsersController : ApiControllerBase
{
    private readonly IIdentityService _identityService;

    public UsersController(IIdentityService identityService)
    {
        _identityService = identityService;
    }

    /// <summary>
    /// Quản trị: Lấy danh sách tất cả tài khoản.
    /// </summary>
    [Authorize(Roles = RoleNames.Administrator)]
    [HttpGet]
    public async Task<IActionResult> GetAllUsers(CancellationToken cancellationToken)
    {
        var users = await _identityService.GetAllUsersAsync(cancellationToken);
        return Success(users);
    }

    /// <summary>
    /// Quản trị: Lấy chi tiết thông tin một tài khoản người dùng.
    /// </summary>
    [Authorize(Roles = RoleNames.Administrator)]
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetUserById(Guid id, CancellationToken cancellationToken)
    {
        var user = await _identityService.GetUserByIdAsync(id, cancellationToken);
        return Success(user);
    }

    /// <summary>
    /// Quản trị: Phân quyền vai trò người dùng.
    /// </summary>
    [Authorize(Roles = RoleNames.Administrator)]
    [HttpPut("{id:guid}/roles")]
    public async Task<IActionResult> UpdateUserRoles(
        Guid id,
        [FromBody] UpdateUserRolesRequestDto dto,
        CancellationToken cancellationToken)
    {
        await _identityService.UpdateUserRolesAsync(id, dto, cancellationToken);
        return Success<object?>(null, "Cập nhật vai trò người dùng thành công.");
    }

    /// <summary>
    /// Quản trị: Khóa tài khoản người dùng.
    /// </summary>
    [Authorize(Roles = RoleNames.Administrator)]
    [HttpPost("{id:guid}/lock")]
    public async Task<IActionResult> LockUser(Guid id, CancellationToken cancellationToken)
    {
        await _identityService.LockUserAsync(id, cancellationToken);
        return Success<object?>(null, "Tài khoản đã được khóa thành công.");
    }

    /// <summary>
    /// Quản trị: Mở khóa tài khoản người dùng.
    /// </summary>
    [Authorize(Roles = RoleNames.Administrator)]
    [HttpPost("{id:guid}/unlock")]
    public async Task<IActionResult> UnlockUser(Guid id, CancellationToken cancellationToken)
    {
        await _identityService.UnlockUserAsync(id, cancellationToken);
        return Success<object?>(null, "Tài khoản đã được mở khóa thành công.");
    }

    /// <summary>
    /// Thống kê tổng quan số liệu Dashboard (Admin / Organizer).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpGet("dashboard-summary")]
    public async Task<IActionResult> GetDashboardSummary(
        [FromServices] ConferenceAI.Core.Application.Conferences.Services.IConferenceService conferenceService,
        CancellationToken cancellationToken)
    {
        var summary = await conferenceService.GetDashboardSummaryAsync(cancellationToken);
        return Success(summary);
    }
}

