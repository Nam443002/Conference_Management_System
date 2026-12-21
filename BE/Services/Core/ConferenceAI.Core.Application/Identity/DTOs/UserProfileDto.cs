using ConferenceAI.Constants.Authorization;

namespace ConferenceAI.Core.Application.Identity.DTOs;

public sealed class UserProfileDto
{
    public Guid Id { get; set; }

    public string FullName { get; set; } = string.Empty;

    public string Email { get; set; } = string.Empty;

    public string Organization { get; set; } = string.Empty;

    public string Country { get; set; } = string.Empty;

    public string? AcademicTitle { get; set; }

    public string? Department { get; set; }

    public string? PhoneNumber { get; set; }

    public string? Orcid { get; set; }

    public string? ResearchFields { get; set; }

    public string? ProfileUrl { get; set; }

    public string? AvatarUrl { get; set; }

    public string? AcademicProofFileName { get; set; }

    public bool HasAcademicProof { get; set; }

    public UserStatus Status { get; set; }

    public DateTime? EmailVerifiedAt { get; set; }

    public DateTime? LastLoginAt { get; set; }

    public IReadOnlyList<string> Roles { get; set; } = [];
}

