using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Reports.Services;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Authorize(Roles = $"{RoleNames.Administrator},{RoleNames.Organizer}")]
[Route("api/reports")]
public class ReportsController : ApiControllerBase
{
    private readonly IReportService _reportService;

    public ReportsController(IReportService reportService)
    {
        _reportService = reportService;
    }

    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary(
        [FromQuery] Guid? conferenceId,
        CancellationToken cancellationToken)
    {
        var result = await _reportService.GetSummaryAsync(conferenceId, cancellationToken);
        return Success(result);
    }
}
