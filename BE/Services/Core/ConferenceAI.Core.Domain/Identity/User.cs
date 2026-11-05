using ConferenceAI.Constants.Authorization;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Identity;

public class User : AuditedEntity
{
    private User()
    {
    }

    public User(
        string fullName,
        string email,
        string passwordHash,
        string organization,
        string country)
    {
        if (string.IsNullOrWhiteSpace(fullName))
        {
            throw new ArgumentException(
                "Họ tên không được để trống.");
        }

        if (string.IsNullOrWhiteSpace(email))
        {
            throw new ArgumentException(
                "Email không được để trống.");
        }

        if (string.IsNullOrWhiteSpace(passwordHash))
        {
            throw new ArgumentException(
                "Mật khẩu đã băm không được để trống.");
        }

        FullName = fullName.Trim();
        Email = email.Trim().ToLowerInvariant();
        PasswordHash = passwordHash;
        Organization = organization.Trim();
        Country = country.Trim();
        Status = UserStatus.PendingVerification;
    }

    public string FullName { get; private set; } = string.Empty;

    public string Email { get; private set; } = string.Empty;

    public string PasswordHash { get; private set; } = string.Empty;

    public string Organization { get; private set; } = string.Empty;

    public string Country { get; private set; } = string.Empty;

    public UserStatus Status { get; private set; }

    public DateTime? EmailVerifiedAt { get; private set; }

    public DateTime? LastLoginAt { get; private set; }

    public ICollection<UserRole> UserRoles { get; private set; }
        = new List<UserRole>();

    public void VerifyEmail()
    {
        EmailVerifiedAt = DateTime.UtcNow;
        Status = UserStatus.Active;
    }

    public void RecordLogin()
    {
        LastLoginAt = DateTime.UtcNow;
    }

    public void Lock()
    {
        Status = UserStatus.Locked;
    }

    public void Unlock()
    {
        Status = EmailVerifiedAt.HasValue
            ? UserStatus.Active
            : UserStatus.PendingVerification;
    }

    public void ChangePassword(string newPasswordHash)
    {
        if (string.IsNullOrWhiteSpace(newPasswordHash))
        {
            throw new ArgumentException(
                "Mật khẩu mới không hợp lệ.");
        }

        PasswordHash = newPasswordHash;
    }
}