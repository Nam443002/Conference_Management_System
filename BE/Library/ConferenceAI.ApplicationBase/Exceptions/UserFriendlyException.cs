namespace ConferenceAI.ApplicationBase.Exceptions;

public class UserFriendlyException : Exception
{
    public UserFriendlyException(
        string message,
        string? errorCode = null,
        int statusCode = 400)
        : base(message)
    {
        ErrorCode = errorCode;
        StatusCode = statusCode;
    }

    public string? ErrorCode { get; }

    public int StatusCode { get; }
}