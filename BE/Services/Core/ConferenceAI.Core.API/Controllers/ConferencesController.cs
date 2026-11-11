using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Conferences;
using ConferenceAI.Core.Application.Conferences.DTOs;
using ConferenceAI.Core.Application.Conferences.Services;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Route("api/conferences")]
public class ConferencesController : ApiControllerBase
{
    private readonly IConferenceService _conferenceService;

    public ConferencesController(IConferenceService conferenceService)
    {
        _conferenceService = conferenceService;
    }

    /// <summary>
    /// UC-02: Lấy danh sách hội thảo (có thể lọc theo trạng thái và tìm kiếm).
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetConferences(
        [FromQuery] ConferenceStatus? status,
        [FromQuery] string? search,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.GetConferencesAsync(status, search, cancellationToken);
        return Success(result);
    }

    /// <summary>
    /// UC-02: Xem chi tiết hội thảo (bao gồm danh sách chủ đề và mốc thời hạn).
    /// </summary>
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.GetConferenceByIdAsync(id, cancellationToken);
        return Success(result);
    }

    /// <summary>
    /// UC-02: Tạo hội thảo mới (Organizer / Admin).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] CreateConferenceDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.CreateConferenceAsync(dto, cancellationToken);
        return Success(result, "Tạo hội thảo thành công.");
    }

    /// <summary>
    /// UC-02: Cập nhật thông tin hội thảo (Organizer sở hữu hoặc Admin).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpdateConferenceDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.UpdateConferenceAsync(id, dto, cancellationToken);
        return Success(result, "Cập nhật hội thảo thành công.");
    }

    /// <summary>
    /// UC-02: Xóa hội thảo (Organizer sở hữu hoặc Admin).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(
        Guid id,
        CancellationToken cancellationToken)
    {
        await _conferenceService.DeleteConferenceAsync(id, cancellationToken);
        return Success<object?>(null, "Xóa hội thảo thành công.");
    }

    /// <summary>
    /// UC-02: Chuyển đổi trạng thái hội thảo (tuân thủ quy trình tuần tự).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/status")]
    public async Task<IActionResult> ChangeStatus(
        Guid id,
        [FromBody] ChangeConferenceStatusDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.ChangeStatusAsync(id, dto.Status, cancellationToken);
        return Success(result, $"Chuyển trạng thái hội thảo sang {dto.Status} thành công.");
    }

    /// <summary>
    /// UC-02: Xuất bản nhận bài (Draft -> OpenForSubmission).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/publish")]
    public async Task<IActionResult> Publish(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.ChangeStatusAsync(id, ConferenceStatus.OpenForSubmission, cancellationToken);
        return Success(result, "Hội thảo đã được xuất bản mở nhận bài thành công.");
    }

    /// <summary>
    /// UC-02: Đóng nhận bài (OpenForSubmission -> SubmissionClosed).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/close-submission")]
    public async Task<IActionResult> CloseSubmission(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.ChangeStatusAsync(id, ConferenceStatus.SubmissionClosed, cancellationToken);
        return Success(result, "Đã đóng cổng nhận bài của hội thảo.");
    }

    /// <summary>
    /// UC-02: Bắt đầu giai đoạn phản biện (SubmissionClosed -> UnderReview).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/start-review")]
    public async Task<IActionResult> StartReview(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.ChangeStatusAsync(id, ConferenceStatus.UnderReview, cancellationToken);
        return Success(result, "Hội thảo đã chuyển sang giai đoạn phản biện.");
    }

    /// <summary>
    /// UC-02: Hoàn tất hội thảo (UnderReview -> Completed).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/complete")]
    public async Task<IActionResult> Complete(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.ChangeStatusAsync(id, ConferenceStatus.Completed, cancellationToken);
        return Success(result, "Hội thảo đã được đánh dấu hoàn tất.");
    }

    /// <summary>
    /// UC-02: Lưu trữ hội thảo (Completed -> Archived).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/archive")]
    public async Task<IActionResult> Archive(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.ChangeStatusAsync(id, ConferenceStatus.Archived, cancellationToken);
        return Success(result, "Hội thảo đã được lưu trữ vào kho tư liệu.");
    }

    /// <summary>
    /// Thiết lập tiêu chí phản biện cho hội thảo (Organizer / Admin).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPut("{id:guid}/review-criteria")]
    public async Task<IActionResult> UpdateReviewCriteria(
        Guid id,
        [FromBody] UpdateReviewCriteriaRequestDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.UpdateReviewCriteriaAsync(id, dto, cancellationToken);
        return Success(result, "Cập nhật tiêu chí phản biện thành công.");
    }

    /// <summary>
    /// Mở lại nhận bài cho hội thảo từ SubmissionClosed sang OpenForSubmission (Organizer / Admin).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/reopen-submission")]
    public async Task<IActionResult> ReopenSubmission(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.ReopenSubmissionAsync(id, cancellationToken);
        return Success(result, "Mở lại nhận bài cho hội thảo thành công.");
    }

    /// <summary>
    /// Tổng quan số liệu thống kê cho Dashboard (Organizer / Admin).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpGet("dashboard-summary")]
    public async Task<IActionResult> GetDashboardSummary(CancellationToken cancellationToken)
    {
        var result = await _conferenceService.GetDashboardSummaryAsync(cancellationToken);
        return Success(result);
    }
}

