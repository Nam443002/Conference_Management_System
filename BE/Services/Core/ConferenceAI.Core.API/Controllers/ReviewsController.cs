using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Reviews.DTOs;
using ConferenceAI.Core.Application.Reviews.Services;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Authorize]
[Route("api/reviews")]
public class ReviewsController : ApiControllerBase
{
    private readonly IReviewService _reviewService;

    public ReviewsController(IReviewService reviewService)
    {
        _reviewService = reviewService;
    }

    [Authorize(Roles = $"{RoleNames.Administrator},{RoleNames.Organizer}")]
    [HttpGet("reviewers")]
    public async Task<IActionResult> GetReviewerCandidates(
        [FromQuery] Guid? paperId = null,
        CancellationToken cancellationToken = default)
    {
        var result = await _reviewService.GetReviewerCandidatesAsync(paperId, cancellationToken);
        return Success(result);
    }

    [HttpGet("assignments")]
    public async Task<IActionResult> GetAssignments(
        [FromQuery] Guid? paperId,
        [FromQuery] bool mineOnly = false,
        CancellationToken cancellationToken = default)
    {
        var result = await _reviewService.GetAssignmentsAsync(paperId, mineOnly, cancellationToken);
        return Success(result);
    }

    [Authorize(Roles = $"{RoleNames.Administrator},{RoleNames.Organizer}")]
    [HttpPost("assignments")]
    public async Task<IActionResult> AssignReviewer(
        [FromBody] AssignReviewerDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _reviewService.AssignReviewerAsync(dto, cancellationToken);
        return Success(result, "Đã phân công phản biện thành công.");
    }

    [Authorize(Roles = $"{RoleNames.Administrator},{RoleNames.Organizer}")]
    [HttpDelete("assignments/{id:guid}")]
    public async Task<IActionResult> CancelAssignment(
        Guid id,
        CancellationToken cancellationToken)
    {
        await _reviewService.CancelAssignmentAsync(id, cancellationToken);
        return Success(true, "Đã hủy phân công phản biện.");
    }

    [Authorize(Roles = RoleNames.Reviewer)]
    [HttpPost("assignments/{id:guid}/accept")]
    public async Task<IActionResult> AcceptAssignment(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _reviewService.AcceptAssignmentAsync(id, cancellationToken);
        return Success(result, "Đã chấp nhận lời mời phản biện.");
    }

    [Authorize(Roles = RoleNames.Reviewer)]
    [HttpPost("assignments/{id:guid}/decline")]
    public async Task<IActionResult> DeclineAssignment(
        Guid id,
        [FromBody] DeclineAssignmentDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _reviewService.DeclineAssignmentAsync(id, dto, cancellationToken);
        return Success(result, "Đã từ chối lời mời phản biện.");
    }

    [Authorize(Roles = RoleNames.Reviewer)]
    [HttpPut("assignments/{id:guid}/draft")]
    public async Task<IActionResult> SaveDraftReview(
        Guid id,
        [FromBody] SubmitReviewDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _reviewService.SaveDraftReviewAsync(id, dto, cancellationToken);
        return Success(result, "Đã lưu nháp đánh giá phản biện.");
    }

    [Authorize(Roles = RoleNames.Reviewer)]
    [HttpPost("assignments/{id:guid}/submit")]
    public async Task<IActionResult> SubmitReview(
        Guid id,
        [FromBody] SubmitReviewDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _reviewService.SubmitReviewAsync(id, dto, cancellationToken);
        return Success(result, "Đã nộp đánh giá phản biện thành công.");
    }
}
