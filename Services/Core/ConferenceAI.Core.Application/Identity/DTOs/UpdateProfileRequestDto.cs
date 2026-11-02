namespace ConferenceAI.Core.Application.Identity.DTOs;

public sealed class UpdateProfileRequestDto
{
    public string FullName { get; set; } = string.Empty;

    public string Organization { get; set; } = string.Empty;

    public string Country { get; set; } = string.Empty;

    public string? AcademicTitle { get; set; }

    public string? Department { get; set; }

    public string? PhoneNumber { get; set; }

    public string? Orcid { get; set; }

    public string? ResearchFields { get; set; }

    public string? ProfileUrl { get; set; }
}

