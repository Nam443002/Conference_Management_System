using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Conferences.DTOs;
using ConferenceAI.Core.Application.Conferences.Services;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Route("api/conferences/{conferenceId:guid}/deadlines")]
public class DeadlinesController : ApiControllerBase
{
    private readonly IConferenceService _conferenceService;

    public DeadlinesController(IConferenceService conferenceService)
    {
        _conferenceService = conferenceService;
    }

    /// <summary>
    /// UC-02: Lấy danh sách các mốc thời hạn của hội thảo.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetDeadlines(
        Guid conferenceId,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.GetDeadlinesAsync(conferenceId, cancellationToken);
        return Success(result);
    }

    /// <summary>
    /// UC-02: Thêm mốc thời hạn mới cho hội thảo.
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPost]
    public async Task<IActionResult> CreateDeadline(
        Guid conferenceId,
        [FromBody] CreateDeadlineDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.CreateDeadlineAsync(conferenceId, dto, cancellationToken);
        return Success(result, "Thêm mốc thời hạn thành công.");
    }

    /// <summary>
    /// UC-02: Cập nhật mốc thời hạn.
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdateDeadline(
        Guid conferenceId,
        Guid id,
        [FromBody] UpdateDeadlineDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _conferenceService.UpdateDeadlineAsync(conferenceId, id, dto, cancellationToken);
        return Success(result, "Cập nhật mốc thời hạn thành công.");
    }

    /// <summary>
    /// UC-02: Xóa mốc thời hạn.
    /// </summary>
    [Authorize(Roles = $"{RoleNames.Organizer},{RoleNames.Administrator}")]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteDeadline(
        Guid conferenceId,
        Guid id,
        CancellationToken cancellationToken)
    {
        await _conferenceService.DeleteDeadlineAsync(conferenceId, id, cancellationToken);
        return Success<object?>(null, "Xóa mốc thời hạn thành công.");
    }
}

