using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.WebAPIBase.Responses;

namespace ConferenceAI.Core.API.Middlewares;

public class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;

    public ExceptionHandlingMiddleware(
        RequestDelegate next,
        ILogger<ExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (UserFriendlyException exception)
        {
            await WriteResponseAsync(
                context,
                exception.StatusCode,
                exception.Message,
                exception.ErrorCode is null
                    ? null
                    : new[] { exception.ErrorCode });
        }
        catch (UnauthorizedAccessException exception)
        {
            await WriteResponseAsync(
                context,
                StatusCodes.Status401Unauthorized,
                exception.Message);
        }
        catch (KeyNotFoundException exception)
        {
            await WriteResponseAsync(
                context,
                StatusCodes.Status404NotFound,
                exception.Message);
        }
        catch (Exception exception)
        {
            _logger.LogError(
                exception,
                "Unhandled exception for {Method} {Path}",
                context.Request.Method,
                context.Request.Path);

            await WriteResponseAsync(
                context,
                StatusCodes.Status500InternalServerError,
                "Đã xảy ra lỗi hệ thống.");
        }
    }

    private static async Task WriteResponseAsync(
        HttpContext context,
        int statusCode,
        string message,
        IEnumerable<string>? errors = null)
    {
        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/json";

        var response = ApiResponse<object>.Fail(
            message,
            errors,
            context.TraceIdentifier);

        await context.Response.WriteAsJsonAsync(response);
    }
}