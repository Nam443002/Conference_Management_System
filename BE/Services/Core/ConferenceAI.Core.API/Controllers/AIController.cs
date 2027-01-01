using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.WebAPIBase.Controllers;
using ConferenceAI.WebAPIBase.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Authorize]
[Route("api/ai/jobs")]
public sealed class AIController : ApiControllerBase
{
    private readonly IAIProcessingJobService _jobs;
    private readonly ICurrentUserService _currentUser;

    public AIController(
        IAIProcessingJobService jobs,
        ICurrentUserService currentUser)
    {
        _jobs = jobs;
        _currentUser = currentUser;
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        CreateAIProcessingJobRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.DocumentId))
        {
            return BadRequest(
                ApiResponse<object>.Fail(
                    "DocumentId không được để trống."));
        }

        var job = await _jobs.EnqueueAsync(
            request.DocumentId,
            RequireOwnerId(),
            cancellationToken);

        return AcceptedAtAction(
            nameof(Get),
            new
            {
                jobId = job.Id
            },
            ApiResponse<AIProcessingJobDto>.Ok(
                job,
                "Đã đưa tài liệu vào hàng đợi phân tích AI."));
    }

    [HttpGet("{jobId:guid}")]
    public async Task<IActionResult> Get(
        Guid jobId,
        CancellationToken cancellationToken)
    {
        var job = await _jobs.GetAsync(
            jobId,
            RequireOwnerId(),
            cancellationToken)
            ?? throw new KeyNotFoundException(
                "Không tìm thấy AI job.");

        return Success(job);
    }

    [HttpGet("document/{documentId}")]
    public async Task<IActionResult> GetLatestByDocument(
        string documentId,
        CancellationToken cancellationToken)
    {
        var job = await _jobs.GetLatestByDocumentAsync(
            documentId,
            RequireOwnerId(),
            cancellationToken)
            ?? throw new KeyNotFoundException(
                "Chưa có kết quả phân tích AI cho tài liệu này.");

        return Success(job);
    }

    [HttpPost("latest")]
    public async Task<IActionResult> GetLatestBatch(
        GetLatestAIJobsRequest request,
        CancellationToken cancellationToken)
    {
        var jobs = await _jobs.GetLatestByDocumentsAsync(
            request.DocumentIds ?? [],
            RequireOwnerId(),
            cancellationToken);

        return Success(jobs);
    }

    private Guid RequireOwnerId() =>
        _currentUser.UserId
        ?? throw new UnauthorizedAccessException(
            "Không xác định được người dùng hiện tại.");
}

public sealed record CreateAIProcessingJobRequest(
    string DocumentId);

public sealed record GetLatestAIJobsRequest(
    IReadOnlyList<string>? DocumentIds);
