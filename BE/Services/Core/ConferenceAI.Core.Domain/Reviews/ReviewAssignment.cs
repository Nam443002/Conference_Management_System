using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Domain.Papers;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Reviews;

public class ReviewAssignment : AuditedEntity
{
    private ReviewAssignment()
    {
    }

    public ReviewAssignment(
        Guid paperId,
        Guid reviewerId,
        DateTime dueDate,
        string? invitationNote = null,
        Guid? assignedByUserId = null)
    {
        if (paperId == Guid.Empty)
            throw new ArgumentException("Id bài báo không hợp lệ.");

        if (reviewerId == Guid.Empty)
            throw new ArgumentException("Id người phản biện không hợp lệ.");

        PaperId = paperId;
        ReviewerId = reviewerId;
        DueDate = dueDate.Kind == DateTimeKind.Utc ? dueDate : dueDate.ToUniversalTime();
        InvitationNote = invitationNote?.Trim();
        Status = ReviewAssignmentStatus.Assigned;
        AssignedDate = DateTime.UtcNow;
        CreatedBy = assignedByUserId;
        CreatedAt = DateTime.UtcNow;
    }

    public Guid PaperId { get; private set; }

    public Paper Paper { get; private set; } = null!;

    public Guid ReviewerId { get; private set; }

    public ReviewAssignmentStatus Status { get; private set; }

    public DateTime AssignedDate { get; private set; }

    public DateTime DueDate { get; private set; }

    public string? InvitationNote { get; private set; }

    public DateTime? ResponseDate { get; private set; }

    public string? ResponseReason { get; private set; }

    public Review? Review { get; private set; }

    public void AcceptInvitation()
    {
        Status = ReviewAssignmentStatus.Accepted;
        ResponseDate = DateTime.UtcNow;
        UpdatedAt = DateTime.UtcNow;
    }

    public void DeclineInvitation(string? reason = null)
    {
        Status = ReviewAssignmentStatus.Declined;
        ResponseReason = reason?.Trim();
        ResponseDate = DateTime.UtcNow;
        UpdatedAt = DateTime.UtcNow;
    }

    public void MarkCompleted()
    {
        Status = ReviewAssignmentStatus.Completed;
        UpdatedAt = DateTime.UtcNow;
    }
}

