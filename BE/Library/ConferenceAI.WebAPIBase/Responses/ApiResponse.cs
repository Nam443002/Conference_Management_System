namespace ConferenceAI.WebAPIBase.Responses;

public class ApiResponse<T>
{
    public bool Success { get; init; }

    public string Message { get; init; } = string.Empty;

    public T? Data { get; init; }

    public IReadOnlyCollection<string>? Errors { get; init; }

    public string? TraceId { get; init; }

    public static ApiResponse<T> Ok(
        T data,
        string message = "Thao tác thành công.")
    {
        return new ApiResponse<T>
        {
            Success = true,
            Message = message,
            Data = data
        };
    }

    public static ApiResponse<T> Fail(
        string message,
        IEnumerable<string>? errors = null,
        string? traceId = null)
    {
        return new ApiResponse<T>
        {
            Success = false,
            Message = message,
            Errors = errors?.ToArray(),
            TraceId = traceId
        };
    }
}