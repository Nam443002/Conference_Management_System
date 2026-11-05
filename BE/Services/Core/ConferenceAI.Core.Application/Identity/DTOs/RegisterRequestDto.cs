namespace ConferenceAI.Core.Application.Identity.DTOs;

public sealed class RegisterRequestDto
{
    public string FullName { get; set; } = string.Empty;

    public string Email { get; set; } = string.Empty;

    public string Password { get; set; } = string.Empty;

    public string ConfirmPassword { get; set; } = string.Empty;

    public string Organization { get; set; } = string.Empty;

    public string Country { get; set; } = string.Empty;

    public bool AcceptTerms { get; set; }

    // Trường tùy chọn
    public string? AcademicTitle { get; set; }

    public string? Department { get; set; }

    public string? PhoneNumber { get; set; }

    public string? Orcid { get; set; }

    public string? ResearchFields { get; set; }

    public string? ProfileUrl { get; set; }
}

