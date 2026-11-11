using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Conferences.DTOs;
using ConferenceAI.Core.Application.Conferences.Services;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Route("api/conferences/{conferenceId:guid}/topics")]
public class TopicsController : ApiControllerBase
{
    private readonly IConferenceService _conferenceService;

    public TopicsController(IConferenceService conferenceService)
    {
        _conferenceService = conferenceService;
    }

    /// <summary>
    /// UC-02: Lấy danh sách các chủ đề của hội thảo.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetTopics(
        Guid conferenceId,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.GetTopicsAsync(conferenceId, cancellationToken);
        return Success(result);
    }

    /// <summary>
    /// UC-02: Thêm chủ đề mới vào hội thảo (chặn trùng tên không phân biệt hoa thường).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost]
    public async Task<IActionResult> CreateTopic(
        Guid conferenceId,
        [FromBody] CreateTopicDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.CreateTopicAsync(conferenceId, dto, cancellationToken);
        return Success(result, "Thêm chủ đề thành công.");
    }

    /// <summary>
    /// UC-02: Cập nhật chủ đề trong hội thảo.
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdateTopic(
        Guid conferenceId,
        Guid id,
        [FromBody] UpdateTopicDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.UpdateTopicAsync(conferenceId, id, dto, cancellationToken);
        return Success(result, "Cập nhật chủ đề thành công.");
    }

    /// <summary>
    /// UC-02: Xóa chủ đề khỏi hội thảo.
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteTopic(
        Guid conferenceId,
        Guid id,
        CancellationToken cancellationToken)
    {
        await _conferenceService.DeleteTopicAsync(conferenceId, id, cancellationToken);
        return Success<object?>(null, "Xóa chủ đề thành công.");
    }

    /// <summary>
    /// Thay đổi trạng thái hoạt động của chủ đề (Active / Inactive).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPatch("{id:guid}/status")]
    public async Task<IActionResult> ChangeTopicStatus(
        Guid conferenceId,
        Guid id,
        [FromBody] ChangeTopicStatusDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.ChangeTopicStatusAsync(conferenceId, id, dto.Status, cancellationToken);
        return Success(result, $"Cập nhật trạng thái chủ đề sang {dto.Status} thành công.");
    }

    /// <summary>
    /// Kích hoạt lại chủ đề trong hội thảo.
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/activate")]
    public async Task<IActionResult> ActivateTopic(
        Guid conferenceId,
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.ActivateTopicAsync(conferenceId, id, cancellationToken);
        return Success(result, "Kích hoạt chủ đề thành công.");
    }

    /// <summary>
    /// Ngừng sử dụng chủ đề trong hội thảo (tránh xóa cứng khi đã có bài báo).
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost("{id:guid}/deactivate")]
    public async Task<IActionResult> DeactivateTopic(
        Guid conferenceId,
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.DeactivateTopicAsync(conferenceId, id, cancellationToken);
        return Success(result, "Ngừng sử dụng chủ đề thành công.");
    }
}

