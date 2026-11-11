namespace ConferenceAI.Core.Application.Identity.DTOs;

public sealed class VerifyEmailRequestDto
{
    public string Email { get; set; } = string.Empty;

    public string VerificationCode { get; set; } = string.Empty;
}

