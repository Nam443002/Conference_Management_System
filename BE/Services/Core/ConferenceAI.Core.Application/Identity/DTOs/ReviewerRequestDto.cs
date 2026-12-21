using ConferenceAI.Constants.Authorization;

namespace ConferenceAI.Core.Application.Identity.DTOs;

public sealed class ReviewerRequestDto
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public string FullName { get; set; } = string.Empty;

    public string Email { get; set; } = string.Empty;

    public string Institution { get; set; } = string.Empty;

    public string Expertise { get; set; } = string.Empty;

    public string? AcademicProofFileName { get; set; }

    public bool HasAcademicProof { get; set; }

    public ReviewerRequestStatus Status { get; set; }

    public Guid? ReviewedBy { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public string? RejectionReason { get; set; }

    public DateTime CreatedAt { get; set; }
}

