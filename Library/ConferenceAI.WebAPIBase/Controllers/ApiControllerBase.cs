using ConferenceAI.WebAPIBase.Responses;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.WebAPIBase.Controllers;

[ApiController]
[Produces("application/json")]
public abstract class ApiControllerBase : ControllerBase
{
    protected IActionResult Success<T>(
        T data,
        string message = "Thao tác thành công.")
    {
        return Ok(ApiResponse<T>.Ok(data, message));
    }
}