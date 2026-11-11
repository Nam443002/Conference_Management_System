namespace ConferenceAI.Core.Application.Identity.DTOs;

public sealed class CreateReviewerRequestDto
{
    public string Institution { get; set; } = string.Empty;

    public string Expertise { get; set; } = string.Empty;
}

