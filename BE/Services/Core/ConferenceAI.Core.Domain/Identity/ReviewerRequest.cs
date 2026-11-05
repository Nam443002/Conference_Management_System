using ConferenceAI.Constants.Authorization;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Identity;

public class ReviewerRequest : AuditedEntity
{
    private ReviewerRequest()
    {
    }

    public ReviewerRequest(
        Guid userId,
        string institution,
        string expertise)
    {
        if (string.IsNullOrWhiteSpace(institution))
        {
            throw new ArgumentException(
                "Đơn vị công tác không được để trống.");
        }

        if (string.IsNullOrWhiteSpace(expertise))
        {
            throw new ArgumentException(
                "Lĩnh vực chuyên môn không được để trống.");
        }

        UserId = userId;
        Institution = institution.Trim();
        Expertise = expertise.Trim();
        Status = ReviewerRequestStatus.Pending;
    }

    public Guid UserId { get; private set; }

    public User User { get; private set; } = null!;

    public string Institution { get; private set; } = string.Empty;

    public string Expertise { get; private set; } = string.Empty;

    public ReviewerRequestStatus Status { get; private set; }

    public Guid? ReviewedBy { get; private set; }

    public DateTime? ReviewedAt { get; private set; }

    public string? RejectionReason { get; private set; }

    public void Approve(Guid organizerId)
    {
        if (Status != ReviewerRequestStatus.Pending)
        {
            throw new InvalidOperationException(
                "Chỉ yêu cầu đang chờ mới được phê duyệt.");
        }

        Status = ReviewerRequestStatus.Approved;
        ReviewedBy = organizerId;
        ReviewedAt = DateTime.UtcNow;
        RejectionReason = null;
    }

    public void Reject(
        Guid organizerId,
        string reason)
    {
        if (Status != ReviewerRequestStatus.Pending)
        {
            throw new InvalidOperationException(
                "Chỉ yêu cầu đang chờ mới được từ chối.");
        }

        if (string.IsNullOrWhiteSpace(reason))
        {
            throw new ArgumentException(
                "Phải nhập lý do từ chối.");
        }

        Status = ReviewerRequestStatus.Rejected;
        ReviewedBy = organizerId;
        ReviewedAt = DateTime.UtcNow;
        RejectionReason = reason.Trim();
    }

    public void Cancel()
    {
        if (Status != ReviewerRequestStatus.Pending)
        {
            throw new InvalidOperationException(
                "Chỉ yêu cầu đang chờ mới được hủy.");
        }

        Status = ReviewerRequestStatus.Cancelled;
    }
}