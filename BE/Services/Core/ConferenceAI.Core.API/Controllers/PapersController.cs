using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Papers;
using ConferenceAI.Core.Application.Papers.DTOs;
using ConferenceAI.Core.Application.Papers.Services;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Authorize]
[Route("api/papers")]
public class PapersController : ApiControllerBase
{
    private readonly IPaperService _paperService;

    public PapersController(IPaperService paperService)
    {
        _paperService = paperService;
    }

    [HttpGet]
    public async Task<IActionResult> GetPapers(
        [FromQuery] Guid? conferenceId,
        [FromQuery] PaperStatus? status,
        [FromQuery] string? search,
        CancellationToken cancellationToken)
    {
        var result = await _paperService.GetPapersAsync(conferenceId, status, search, cancellationToken);
        return Success(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _paperService.GetPaperByIdAsync(id, cancellationToken);
        return Success(result);
    }

    [HttpPost]
    public async Task<IActionResult> Submit(
        [FromBody] CreatePaperDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _paperService.SubmitPaperAsync(dto, cancellationToken);
        var message = dto.SaveAsDraft ? "Đã lưu nháp bài báo." : "Nộp bài báo thành công.";
        return Success(result, message);
    }

    [HttpPost("{id:guid}/submit")]
    public async Task<IActionResult> SubmitDraft(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _paperService.SubmitDraftPaperAsync(id, cancellationToken);
        return Success(result, "Đã nộp chính thức bài báo nháp.");
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpdatePaperDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _paperService.UpdatePaperAsync(id, dto, cancellationToken);
        return Success(result, "Cập nhật bài báo thành công.");
    }

    [HttpPost("{id:guid}/versions")]
    public async Task<IActionResult> AddVersion(
        Guid id,
        [FromBody] AddPaperVersionDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _paperService.AddPaperVersionAsync(id, dto, cancellationToken);
        return Success(result, "Đã cập nhật phiên bản bài báo mới.");
    }

    [HttpPost("{id:guid}/withdraw")]
    public async Task<IActionResult> Withdraw(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _paperService.WithdrawPaperAsync(id, cancellationToken);
        return Success(result, "Đã rút bài báo thành công.");
    }

    [HttpPut("{id:guid}/ai-analysis")]
    public async Task<IActionResult> UpdateAiAnalysis(
        Guid id,
        [FromBody] UpdatePaperAiDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _paperService.UpdateAiAnalysisAsync(id, dto, cancellationToken);
        return Success(result, "Đã lưu kết quả phân tích AI cho bài báo.");
    }

    [Authorize(Roles = $"{RoleNames.Administrator},{RoleNames.Organizer}")]
    [HttpPost("{id:guid}/decision")]
    public async Task<IActionResult> MakeDecision(
        Guid id,
        [FromBody] MakeDecisionDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _paperService.MakeDecisionAsync(id, dto, cancellationToken);
        return Success(result, "Đã lưu quyết định (chưa công bố) cho bài báo.");
    }

    [Authorize(Roles = $"{RoleNames.Administrator},{RoleNames.Organizer}")]
    [HttpPost("{id:guid}/decision/publish")]
    public async Task<IActionResult> PublishDecision(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _paperService.PublishDecisionAsync(id, cancellationToken);
        return Success(result, "Đã công bố kết quả cho tác giả.");
    }
}
