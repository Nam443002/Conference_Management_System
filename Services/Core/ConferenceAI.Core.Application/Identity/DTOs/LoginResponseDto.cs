namespace ConferenceAI.Core.Application.Identity.DTOs;

public sealed class LoginResponseDto
{
    public string AccessToken { get; set; } = string.Empty;

    public DateTime ExpiresAtUtc { get; set; }

    public UserProfileDto User { get; set; } = null!;
}

