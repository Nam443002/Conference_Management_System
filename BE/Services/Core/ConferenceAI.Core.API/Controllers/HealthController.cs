using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.WebAPIBase.Controllers;
using ConferenceAI.WebAPIBase.Responses;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.API.Controllers;

[Route("api/health")]
public class HealthController : ApiControllerBase
{
    [HttpGet]
    public IActionResult GetHealth()
    {
        return Success(new
        {
            status = "healthy",
            service = "ConferenceAI.Core.API",
            utcTime = DateTime.UtcNow
        });
    }

    [HttpGet("database")]
    public async Task<IActionResult> GetDatabaseHealth(
        [FromServices] ConferenceDbContext dbContext,
        CancellationToken cancellationToken)
    {
        var canConnect = await dbContext.Database
            .CanConnectAsync(cancellationToken);

        if (!canConnect)
        {
            return StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                ApiResponse<object>.Fail(
                    "Không thể kết nối PostgreSQL."));
        }

        return Success(new
        {
            status = "healthy",
            database = "PostgreSQL"
        });
    }
}
