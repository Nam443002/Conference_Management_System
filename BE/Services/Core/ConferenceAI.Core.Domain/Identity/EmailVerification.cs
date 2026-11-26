using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Identity;

public class EmailVerification : BaseEntity
{
    private EmailVerification()
    {
    }

    public EmailVerification(
        Guid userId,
        string tokenHash,
        DateTime expiresAt,
        EmailVerificationPurpose purpose = EmailVerificationPurpose.EmailVerification)
    {
        if (string.IsNullOrWhiteSpace(tokenHash))
        {
            throw new ArgumentException(
                "Mã xác minh không được để trống.");
        }

        if (expiresAt <= DateTime.UtcNow)
        {
            throw new ArgumentException(
                "Thời gian hết hạn phải lớn hơn thời điểm hiện tại.");
        }

        UserId = userId;
        TokenHash = tokenHash;
        ExpiresAt = expiresAt;
        Purpose = purpose;
        CreatedAt = DateTime.UtcNow;
    }

    public Guid UserId { get; private set; }

    public User User { get; private set; } = null!;

    public string TokenHash { get; private set; } = string.Empty;

    public DateTime CreatedAt { get; private set; }

    public DateTime ExpiresAt { get; private set; }

    public EmailVerificationPurpose Purpose { get; private set; }
        = EmailVerificationPurpose.EmailVerification;

    public DateTime? UsedAt { get; private set; }

    public int FailedAttempts { get; private set; }

    public bool IsValid =>
        UsedAt == null &&
        ExpiresAt > DateTime.UtcNow &&
        FailedAttempts < 5;

    public void RecordFailedAttempt() => FailedAttempts++;

    public void MarkAsUsed()
    {
        if (!IsValid)
        {
            throw new InvalidOperationException(
                "Mã xác minh đã hết hạn hoặc đã được sử dụng.");
        }

        UsedAt = DateTime.UtcNow;
    }
}