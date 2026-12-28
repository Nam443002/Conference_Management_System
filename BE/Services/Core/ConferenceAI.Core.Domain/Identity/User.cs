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

    // UC-11: Extended profile fields (optional)
    public string? AcademicTitle { get; private set; }

    public string? Department { get; private set; }

    public string? PhoneNumber { get; private set; }

    public string? Orcid { get; private set; }

    public string? ResearchFields { get; private set; }

    public string? ProfileUrl { get; private set; }

    public string? AvatarUrl { get; private set; }

    public string? AcademicProofFileName { get; private set; }

    public string? AcademicProofFilePath { get; private set; }

    public UserStatus Status { get; private set; }

    public DateTime? EmailVerifiedAt { get; private set; }

    public DateTime? LastLoginAt { get; private set; }

    public ICollection<UserRole> UserRoles { get; private set; }
        = new List<UserRole>();

    public void UpdateProfile(
        string fullName,
        string organization,
        string country,
        string? academicTitle = null,
        string? department = null,
        string? phoneNumber = null,
        string? orcid = null,
        string? researchFields = null,
        string? profileUrl = null)
    {
        if (string.IsNullOrWhiteSpace(fullName))
            throw new ArgumentException("Họ tên không được để trống.");
        if (string.IsNullOrWhiteSpace(organization))
            throw new ArgumentException("Đơn vị công tác không được để trống.");
        if (string.IsNullOrWhiteSpace(country))
            throw new ArgumentException("Quốc gia/khu vực không được để trống.");
        if (string.IsNullOrWhiteSpace(phoneNumber))
            throw new ArgumentException("Số điện thoại không được để trống.");

        FullName = fullName.Trim();
        Organization = organization.Trim();
        Country = country.Trim();
        SetExtendedProfile(
            academicTitle,
            department,
            phoneNumber,
            orcid,
            researchFields,
            profileUrl);
    }

    public void SetExtendedProfile(
        string? academicTitle = null,
        string? department = null,
        string? phoneNumber = null,
        string? orcid = null,
        string? researchFields = null,
        string? profileUrl = null)
    {
        AcademicTitle = string.IsNullOrWhiteSpace(academicTitle) ? null : academicTitle.Trim();
        Department = string.IsNullOrWhiteSpace(department) ? null : department.Trim();
        PhoneNumber = string.IsNullOrWhiteSpace(phoneNumber) ? null : phoneNumber.Trim();
        Orcid = string.IsNullOrWhiteSpace(orcid) ? null : orcid.Trim();
        ResearchFields = string.IsNullOrWhiteSpace(researchFields) ? null : researchFields.Trim();
        ProfileUrl = string.IsNullOrWhiteSpace(profileUrl) ? null : profileUrl.Trim();
        UpdatedAt = DateTime.UtcNow;
    }

    public void UpdateAvatar(string? avatarUrl)
    {
        AvatarUrl = string.IsNullOrWhiteSpace(avatarUrl) ? null : avatarUrl.Trim();
        UpdatedAt = DateTime.UtcNow;
    }

    public void UpdateAcademicProof(string? fileName, string? filePath)
    {
        AcademicProofFileName = string.IsNullOrWhiteSpace(fileName) ? null : fileName.Trim();
        AcademicProofFilePath = string.IsNullOrWhiteSpace(filePath) ? null : filePath.Trim();
        UpdatedAt = DateTime.UtcNow;
    }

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