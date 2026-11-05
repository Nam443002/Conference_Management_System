using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Identity.DTOs;
using ConferenceAI.Core.Application.Identity.Services;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Route("api/reviewer-requests")]
public class ReviewerRequestsController : ApiControllerBase
{
    private readonly IIdentityService _identityService;

    public ReviewerRequestsController(IIdentityService identityService)
    {
        _identityService = identityService;
    }

    /// <summary>
    /// UC-12: Gửi yêu cầu trở thành Người phản biện.
    /// </summary>
    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateReviewerRequest(
        [FromBody] CreateReviewerRequestDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _identityService.CreateReviewerRequestAsync(dto, cancellationToken);
        return Success(result, "Yêu cầu trở thành Người phản biện đã được gửi thành công.");
    }

    /// <summary>
    /// UC-12: Xem danh sách yêu cầu của bản thân.
    /// </summary>
    [Authorize]
    [HttpGet("my-requests")]
    public async Task<IActionResult> GetMyRequests(CancellationToken cancellationToken)
    {
        var result = await _identityService.GetMyReviewerRequestsAsync(cancellationToken);
        return Success(result);
    }

    /// <summary>
    /// UC-12: Ban tổ chức xem danh sách yêu cầu (có thể lọc theo status).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpGet]
    public async Task<IActionResult> GetAllRequests(
        [FromQuery] ReviewerRequestStatus? status,
        CancellationToken cancellationToken)
    {
        var result = await _identityService.GetReviewerRequestsAsync(status, cancellationToken);
        return Success(result);
    }

    /// <summary>
    /// UC-12: Phê duyệt yêu cầu làm Người phản biện.
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/approve")]
    public async Task<IActionResult> Approve(
        Guid id,
        CancellationToken cancellationToken)
    {
        await _identityService.ApproveReviewerRequestAsync(id, cancellationToken);
        return Success<object?>(null, "Yêu cầu đã được phê duyệt. Người dùng đã được cấp vai trò Người phản biện.");
    }

    /// <summary>
    /// UC-12: Từ chối yêu cầu làm Người phản biện.
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/reject")]
    public async Task<IActionResult> Reject(
        Guid id,
        [FromBody] RejectReviewerRequestDto dto,
        CancellationToken cancellationToken)
    {
        await _identityService.RejectReviewerRequestAsync(id, dto, cancellationToken);
        return Success<object?>(null, "Yêu cầu đã bị từ chối.");
    }
}

