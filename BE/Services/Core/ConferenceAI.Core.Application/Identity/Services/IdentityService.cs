using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.AuditLog;
using ConferenceAI.Core.Application.Audit.Services;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Application.Identity.DTOs;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Utilities.Security;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Text.RegularExpressions;

namespace ConferenceAI.Core.Application.Identity.Services;

public sealed class IdentityService : IIdentityService
{
    private const int MaxVerificationSendPerDay = 5;
    private const int VerificationCodeLengthPow = 1_000_000;
    private const int EmailVerificationExpiryHours = 24;
    private const int PasswordResetExpiryMinutes = 15;
    private static readonly Regex PhoneFormatRegex = new(@"^\+?[0-9\s\-().]{9,25}$", RegexOptions.Compiled);

    private readonly IConferenceDbContext _db;
    private readonly IPasswordHasherService _passwordHasher;
    private readonly ITokenService _tokenService;
    private readonly ICurrentUserService _currentUserService;
    private readonly IEmailSender _emailSender;
    private readonly IAuditLogService? _auditLogService;

    public IdentityService(
        IConferenceDbContext db,
        IPasswordHasherService passwordHasher,
        ITokenService tokenService,
        ICurrentUserService currentUserService,
        IEmailSender emailSender,
        IAuditLogService? auditLogService = null)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _tokenService = tokenService;
        _currentUserService = currentUserService;
        _emailSender = emailSender;
        _auditLogService = auditLogService;
    }

    // ─────────────────────────────────────────────────────────
    // UC-11: Đăng ký tài khoản
    // ─────────────────────────────────────────────────────────

    public async Task RegisterAsync(RegisterRequestDto dto, CancellationToken ct = default)
    {
        // Kiểm tra đồng ý điều khoản
        if (!dto.AcceptTerms)
            throw new UserFriendlyException("Bạn phải đồng ý điều khoản sử dụng.");

        // Kiểm tra dữ liệu bắt buộc
        if (string.IsNullOrWhiteSpace(dto.FullName))
            throw new UserFriendlyException("Họ tên không được để trống.");

        if (string.IsNullOrWhiteSpace(dto.Email))
            throw new UserFriendlyException("Email không được để trống.");

        if (string.IsNullOrWhiteSpace(dto.Organization))
            throw new UserFriendlyException("Đơn vị công tác không được để trống.");

        if (string.IsNullOrWhiteSpace(dto.Country))
            throw new UserFriendlyException("Quốc gia/khu vực không được để trống.");

        ValidatePasswordStrength(dto.Password);

        if (dto.Password != dto.ConfirmPassword)
            throw new UserFriendlyException("Mật khẩu xác nhận không khớp.");

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

        var existingUser = await _db.Users
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail, ct);

        if (existingUser != null)
        {
            if (existingUser.Status != UserStatus.PendingVerification)
                throw new UserFriendlyException(
                    "Email đã tồn tại trong hệ thống.",
                    "EMAIL_EXISTS",
                    400);

            // Luồng thay thế 1: Email tồn tại nhưng đang PendingVerification
            await ResendVerificationCodeInternalAsync(existingUser, ct);
            return;
        }

        // Tạo user mới
        var passwordHash = _passwordHasher.Hash(dto.Password);
        var user = new User(
            dto.FullName,
            normalizedEmail,
            passwordHash,
            dto.Organization,
            dto.Country);

        if (!string.IsNullOrWhiteSpace(dto.PhoneNumber))
            ValidatePhoneNumber(dto.PhoneNumber);

        // Lưu các trường tùy chọn nếu có
        user.SetExtendedProfile(
            dto.AcademicTitle,
            dto.Department,
            dto.PhoneNumber,
            dto.Orcid,
            dto.ResearchFields,
            dto.ProfileUrl);

        // Gán vai trò mặc định Author
        var authorRole = await _db.Roles
            .FirstOrDefaultAsync(r => r.Name == RoleNames.Author, ct)
            ?? throw new InvalidOperationException(
                $"Vai trò '{RoleNames.Author}' chưa được khởi tạo trong hệ thống.");

        user.UserRoles.Add(new UserRole(user.Id, authorRole.Id));

        // Sinh mã xác minh
        var code = GenerateVerificationCode();
        var codeHash = _passwordHasher.Hash(code);
        var verification = new EmailVerification(
            user.Id,
            codeHash,
            DateTime.UtcNow.AddHours(EmailVerificationExpiryHours));

        _db.Users.Add(user);
        _db.EmailVerifications.Add(verification);
        await _db.SaveChangesAsync(ct);

        await _emailSender.SendEmailVerificationAsync(user.Email, code, ct);
    }

    // ─────────────────────────────────────────────────────────
    // UC-11: Xác minh email
    // ─────────────────────────────────────────────────────────

    public async Task VerifyEmailAsync(VerifyEmailRequestDto dto, CancellationToken ct = default)
    {
        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail, ct);

        if (user is null)
            throw new UserFriendlyException("Thông tin xác minh không hợp lệ.");

        if (user.Status == UserStatus.Active)
            throw new UserFriendlyException("Tài khoản đã được xác minh trước đó.");

        var verification = await _db.EmailVerifications
            .Where(v => v.UserId == user.Id
                && v.Purpose == EmailVerificationPurpose.EmailVerification)
            .OrderByDescending(v => v.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (verification is null || !verification.IsValid)
            throw new UserFriendlyException(
                "Mã xác minh đã hết hạn hoặc không hợp lệ. Vui lòng yêu cầu gửi lại mã.");

        if (!_passwordHasher.Verify(dto.VerificationCode, verification.TokenHash))
        {
            verification.RecordFailedAttempt();
            await _db.SaveChangesAsync(ct);
            throw new UserFriendlyException("Mã xác minh không chính xác.");
        }

        verification.MarkAsUsed();
        user.VerifyEmail();
        await _db.SaveChangesAsync(ct);
    }

    // ─────────────────────────────────────────────────────────
    // UC-11: Gửi lại mã xác minh
    // ─────────────────────────────────────────────────────────

    public async Task ResendVerificationCodeAsync(ResendVerificationRequestDto dto, CancellationToken ct = default)
    {
        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail, ct);

        if (user is null)
            throw new UserFriendlyException("Thông tin xác minh không hợp lệ.");

        if (user.Status != UserStatus.PendingVerification)
            throw new UserFriendlyException("Tài khoản đã được xác minh hoặc không ở trạng thái chờ xác minh.");

        await ResendVerificationCodeInternalAsync(user, ct);
    }

    // ─────────────────────────────────────────────────────────
    // UC-01: Đăng nhập
    // ─────────────────────────────────────────────────────────

    public async Task<LoginResponseDto> LoginAsync(LoginRequestDto dto, CancellationToken ct = default)
    {
        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

        var user = await _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail, ct);

        // Ngoại lệ 1: Không tiết lộ email có tồn tại hay không
        if (user is null || !_passwordHasher.Verify(dto.Password, user.PasswordHash))
            throw new UserFriendlyException(
                "Email hoặc mật khẩu không chính xác.",
                "INVALID_CREDENTIALS",
                401);

        // Ngoại lệ 2: Tài khoản bị khóa
        if (user.Status == UserStatus.Locked)
            throw new UserFriendlyException(
                "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.",
                "ACCOUNT_LOCKED",
                403);

        // Tiền điều kiện 2: Chưa xác minh email
        if (user.Status == UserStatus.PendingVerification)
            throw new UserFriendlyException(
                "Tài khoản chưa xác minh email.",
                "EMAIL_NOT_VERIFIED",
                403);

        user.RecordLogin();

        var roles = user.UserRoles
            .Select(ur => ur.Role.Name)
            .ToList()
            .AsReadOnly();

        var tokenResult = _tokenService.CreateAccessToken(user, roles);

        await _db.SaveChangesAsync(ct);

        return new LoginResponseDto
        {
            AccessToken = tokenResult.AccessToken,
            ExpiresAtUtc = tokenResult.ExpiresAt,
            User = MapToUserProfileDto(user, roles)
        };
    }

    // ─────────────────────────────────────────────────────────
    // UC-11: Lấy và cập nhật hồ sơ
    // ─────────────────────────────────────────────────────────

    public async Task<UserProfileDto> GetCurrentUserProfileAsync(CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();

        var user = await _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy tài khoản.", statusCode: 404);

        var roles = user.UserRoles.Select(ur => ur.Role.Name).ToList().AsReadOnly();
        return MapToUserProfileDto(user, roles);
    }

    public async Task<UserProfileDto> UpdateProfileAsync(UpdateProfileRequestDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.FullName))
            throw new UserFriendlyException("Họ tên không được để trống.", "FULLNAME_REQUIRED", 400);

        if (string.IsNullOrWhiteSpace(dto.Organization))
            throw new UserFriendlyException("Đơn vị công tác không được để trống.", "ORGANIZATION_REQUIRED", 400);

        if (string.IsNullOrWhiteSpace(dto.Country))
            throw new UserFriendlyException("Quốc gia/khu vực không được để trống.", "COUNTRY_REQUIRED", 400);

        if (string.IsNullOrWhiteSpace(dto.PhoneNumber))
            throw new UserFriendlyException("Số điện thoại là bắt buộc.", "PHONE_REQUIRED", 400);

        ValidatePhoneNumber(dto.PhoneNumber);

        var userId = GetCurrentUserId();

        var user = await _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy tài khoản.", statusCode: 404);

        user.UpdateProfile(
            dto.FullName,
            dto.Organization,
            dto.Country,
            dto.AcademicTitle,
            dto.Department,
            dto.PhoneNumber,
            dto.Orcid,
            dto.ResearchFields,
            dto.ProfileUrl);

        await _db.SaveChangesAsync(ct);

        var roles = user.UserRoles.Select(ur => ur.Role.Name).ToList().AsReadOnly();
        return MapToUserProfileDto(user, roles);
    }

    public async Task<string?> UpdateAvatarAsync(string? avatarUrl, CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();

        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy tài khoản.", statusCode: 404);

        var previousAvatarUrl = user.AvatarUrl;
        var normalizedAvatarUrl = string.IsNullOrWhiteSpace(avatarUrl) ? null : avatarUrl.Trim();
        user.UpdateAvatar(normalizedAvatarUrl);

        await _db.SaveChangesAsync(ct);

        if (_auditLogService != null)
        {
            await _auditLogService.LogAsync(
                normalizedAvatarUrl is null ? "DeleteAvatar" : "UpdateAvatar",
                "User",
                user.Id.ToString(),
                details: normalizedAvatarUrl is null
                    ? "Xóa ảnh đại diện tài khoản."
                    : "Cập nhật ảnh đại diện tài khoản.",
                ct: ct);
        }

        return previousAvatarUrl;
    }

    public async Task<string?> UpdateAcademicProofAsync(
        string? fileName,
        string? filePath,
        CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();

        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy tài khoản.", statusCode: 404);

        var previousFilePath = user.AcademicProofFilePath;
        var normalizedFileName = string.IsNullOrWhiteSpace(fileName) ? null : fileName.Trim();
        var normalizedFilePath = string.IsNullOrWhiteSpace(filePath) ? null : filePath.Trim();

        user.UpdateAcademicProof(normalizedFileName, normalizedFilePath);
        await _db.SaveChangesAsync(ct);

        if (_auditLogService != null)
        {
            await _auditLogService.LogAsync(
                normalizedFilePath is null ? "DeleteAcademicProof" : "UploadAcademicProof",
                "User",
                user.Id.ToString(),
                details: normalizedFilePath is null
                    ? "Xóa tài liệu minh chứng học vị."
                    : $"Tải lên tài liệu minh chứng học vị: {normalizedFileName}.",
                ct: ct);
        }

        return previousFilePath;
    }

    public async Task<(string FileName, string FilePath)?> GetAcademicProofFileInfoAsync(
        Guid userId,
        CancellationToken ct = default)
    {
        var user = await _db.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.AcademicProofFileName, u.AcademicProofFilePath })
            .FirstOrDefaultAsync(ct);

        if (user is null || string.IsNullOrWhiteSpace(user.AcademicProofFilePath))
        {
            return null;
        }

        var displayName = string.IsNullOrWhiteSpace(user.AcademicProofFileName)
            ? user.AcademicProofFilePath
            : user.AcademicProofFileName;

        return (displayName, user.AcademicProofFilePath);
    }

    // ─────────────────────────────────────────────────────────
    // UC-12: Reviewer Requests
    // ─────────────────────────────────────────────────────────

    public async Task<ReviewerRequestDto> CreateReviewerRequestAsync(CreateReviewerRequestDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Institution))
            throw new UserFriendlyException("Đơn vị công tác không được để trống.");

        if (string.IsNullOrWhiteSpace(dto.Expertise))
            throw new UserFriendlyException(
                "Phải có ít nhất một lĩnh vực chuyên môn.",
                "EXPERTISE_REQUIRED",
                400);

        var userId = GetCurrentUserId();

        // Kiểm tra user đã có vai trò Reviewer chưa
        var hasReviewerRole = await _db.UserRoles
            .AnyAsync(ur => ur.UserId == userId
                && ur.Role.Name == RoleNames.Reviewer, ct);

        if (hasReviewerRole)
            throw new UserFriendlyException(
                "Bạn đã có vai trò Người phản biện.",
                "ALREADY_REVIEWER",
                400);

        // Kiểm tra có yêu cầu đang Pending không
        var hasPendingRequest = await _db.ReviewerRequests
            .AnyAsync(r => r.UserId == userId
                && r.Status == ReviewerRequestStatus.Pending, ct);

        if (hasPendingRequest)
            throw new UserFriendlyException(
                "Bạn đã có yêu cầu đang chờ xét duyệt.",
                "PENDING_REQUEST_EXISTS",
                400);

        var request = new ReviewerRequest(userId, dto.Institution, dto.Expertise);
        _db.ReviewerRequests.Add(request);
        await _db.SaveChangesAsync(ct);

        // Lấy user để map FullName, Email và minh chứng học vị
        var user = await _db.Users.FindAsync([userId], ct)
            ?? throw new InvalidOperationException("Không tìm thấy thông tin người dùng.");

        return MapToReviewerRequestDto(request, user);
    }

    public async Task<IReadOnlyList<ReviewerRequestDto>> GetMyReviewerRequestsAsync(CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();

        var requests = await _db.ReviewerRequests
            .Include(r => r.User)
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(ct);

        return requests
            .Select(r => MapToReviewerRequestDto(r, r.User))
            .ToList()
            .AsReadOnly();
    }

    public async Task<IReadOnlyList<ReviewerRequestDto>> GetReviewerRequestsAsync(
        ReviewerRequestStatus? status,
        CancellationToken ct = default)
    {
        var query = _db.ReviewerRequests
            .Include(r => r.User)
            .AsQueryable();

        if (status.HasValue)
            query = query.Where(r => r.Status == status.Value);

        var requests = await query
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(ct);

        return requests
            .Select(r => MapToReviewerRequestDto(r, r.User))
            .ToList()
            .AsReadOnly();
    }

    public async Task ApproveReviewerRequestAsync(Guid requestId, CancellationToken ct = default)
    {
        var reviewerUserId = GetCurrentUserId();

        var request = await _db.ReviewerRequests
            .FirstOrDefaultAsync(r => r.Id == requestId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy yêu cầu.", statusCode: 404);

        request.Approve(reviewerUserId);

        // Luồng thay thế 1 (UC-12): Giữ vai trò Author, bổ sung Reviewer
        var reviewerRole = await _db.Roles
            .FirstOrDefaultAsync(r => r.Name == RoleNames.Reviewer, ct)
            ?? throw new InvalidOperationException(
                $"Vai trò '{RoleNames.Reviewer}' chưa được khởi tạo trong hệ thống.");

        var alreadyHasReviewerRole = await _db.UserRoles
            .AnyAsync(ur => ur.UserId == request.UserId
                && ur.RoleId == reviewerRole.Id, ct);

        if (!alreadyHasReviewerRole)
        {
            var newUserRole = new UserRole(request.UserId, reviewerRole.Id, reviewerUserId);
            _db.UserRoles.Add(newUserRole);
        }

        await _db.SaveChangesAsync(ct);

        if (_auditLogService != null)
        {
            await _auditLogService.LogAsync(
                AuditAction.Approve,
                "ReviewerRequest",
                request.Id.ToString(),
                details: $"Phê duyệt yêu cầu Reviewer {request.Id} cho người dùng {request.UserId}.",
                ct: ct);
        }
    }

    public async Task RejectReviewerRequestAsync(Guid requestId, RejectReviewerRequestDto dto, CancellationToken ct = default)
    {
        var reviewerUserId = GetCurrentUserId();

        var request = await _db.ReviewerRequests
            .FirstOrDefaultAsync(r => r.Id == requestId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy yêu cầu.", statusCode: 404);

        request.Reject(reviewerUserId, dto.Reason);
        await _db.SaveChangesAsync(ct);

        if (_auditLogService != null)
        {
            await _auditLogService.LogAsync(
                AuditAction.Reject,
                "ReviewerRequest",
                request.Id.ToString(),
                details: $"Từ chối yêu cầu Reviewer {request.Id} của người dùng {request.UserId}. Lý do: {dto.Reason}",
                ct: ct);
        }
    }

    // ─────────────────────────────────────────────────────────
    // Quản trị tài khoản (Administrator)
    // ─────────────────────────────────────────────────────────

    public async Task<IReadOnlyList<UserProfileDto>> GetAllUsersAsync(CancellationToken ct = default)
    {
        var users = await _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .OrderBy(u => u.FullName)
            .ToListAsync(ct);

        return users
            .Select(u =>
            {
                var roles = u.UserRoles.Select(ur => ur.Role.Name).ToList().AsReadOnly();
                return MapToUserProfileDto(u, roles);
            })
            .ToList()
            .AsReadOnly();
    }

    public async Task LockUserAsync(Guid userId, CancellationToken ct = default)
    {
        var adminId = GetCurrentUserId();

        if (adminId == userId)
            throw new UserFriendlyException(
                "Quản trị viên không thể tự khóa tài khoản của mình.",
                "CANNOT_LOCK_SELF",
                400);

        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy tài khoản.", statusCode: 404);

        user.Lock();
        await _db.SaveChangesAsync(ct);

        if (_auditLogService != null)
        {
            await _auditLogService.LogAsync(
                AuditAction.StatusChange,
                "User",
                user.Id.ToString(),
                details: $"Khóa tài khoản người dùng {user.Id} ({user.Email}).",
                ct: ct);
        }
    }

    public async Task UnlockUserAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new UserFriendlyException("Không tìm thấy tài khoản.", statusCode: 404);

        user.Unlock();
        await _db.SaveChangesAsync(ct);

        if (_auditLogService != null)
        {
            await _auditLogService.LogAsync(
                AuditAction.StatusChange,
                "User",
                user.Id.ToString(),
                details: $"Mở khóa tài khoản người dùng {user.Id} ({user.Email}).",
                ct: ct);
        }
    }


    // ─────────────────────────────────────────────────────────
    // Quản trị: Chi tiết tài khoản và cập nhật vai trò
    // ─────────────────────────────────────────────────────────

    public async Task<UserProfileDto> GetUserByIdAsync(
        Guid userId,
        CancellationToken ct = default)
    {
        var user = await _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new UserFriendlyException(
                "Không tìm thấy tài khoản người dùng.",
                statusCode: 404);

        var roles = user.UserRoles
            .Select(ur => ur.Role.Name)
            .ToList()
            .AsReadOnly();

        return MapToUserProfileDto(user, roles);
    }

    public async Task UpdateUserRolesAsync(
        Guid userId,
        UpdateUserRolesRequestDto dto,
        CancellationToken ct = default)
    {
        var currentAdminId = GetCurrentUserId();

        if (dto.Roles is null || dto.Roles.Count == 0)
        {
            throw new UserFriendlyException(
                "Danh sách vai trò không được để trống.",
                "ROLES_EMPTY",
                400);
        }

        var allowedRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            RoleNames.Administrator,
            RoleNames.Organizer,
            RoleNames.Author,
            RoleNames.Reviewer
        };

        foreach (var roleName in dto.Roles)
        {
            if (string.IsNullOrWhiteSpace(roleName)
                || !allowedRoles.Contains(roleName))
            {
                throw new UserFriendlyException(
                    $"Vai trò '{roleName}' không hợp lệ trong hệ thống.",
                    "INVALID_ROLE",
                    400);
            }
        }

        if (currentAdminId == userId
            && !dto.Roles.Any(r => string.Equals(
                r,
                RoleNames.Administrator,
                StringComparison.OrdinalIgnoreCase)))
        {
            throw new UserFriendlyException(
                "Quản trị viên không thể tự gỡ quyền Administrator của chính mình.",
                "CANNOT_REMOVE_SELF_ADMIN",
                400);
        }

        var user = await _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new UserFriendlyException(
                "Không tìm thấy tài khoản người dùng.",
                statusCode: 404);

        // Chuẩn hóa tên role theo giá trị chuẩn trong hệ thống.
        var roleMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [RoleNames.Administrator] = RoleNames.Administrator,
            [RoleNames.Organizer] = RoleNames.Organizer,
            [RoleNames.Author] = RoleNames.Author,
            [RoleNames.Reviewer] = RoleNames.Reviewer
        };

        var distinctRoleNames = dto.Roles
            .Select(r => roleMap[r])
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var dbRoles = await _db.Roles
            .Where(r => distinctRoleNames.Contains(r.Name))
            .ToListAsync(ct);

        if (dbRoles.Count != distinctRoleNames.Count)
        {
            throw new UserFriendlyException(
                "Một số vai trò không tìm thấy trong cơ sở dữ liệu.",
                "ROLE_NOT_FOUND",
                400);
        }

        _db.UserRoles.RemoveRange(user.UserRoles);

        foreach (var role in dbRoles)
        {
            user.UserRoles.Add(new UserRole(
                user.Id,
                role.Id,
                currentAdminId));
        }

        await _db.SaveChangesAsync(ct);

        if (_auditLogService != null)
        {
            await _auditLogService.LogAsync(
                "UpdateUserRoles",
                "User",
                user.Id.ToString(),
                details: $"Cập nhật vai trò người dùng thành: {string.Join(", ", distinctRoleNames)}",
                ct: ct);
        }
    }

    // ─────────────────────────────────────────────────────────
    // Đổi mật khẩu và đặt lại mật khẩu
    // ─────────────────────────────────────────────────────────

    public async Task ChangePasswordAsync(
        ChangePasswordRequestDto dto,
        CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();

        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new UserFriendlyException(
                "Không tìm thấy thông tin tài khoản người dùng.",
                statusCode: 404);

        if (string.IsNullOrWhiteSpace(dto.CurrentPassword)
            || !_passwordHasher.Verify(dto.CurrentPassword, user.PasswordHash))
        {
            throw new UserFriendlyException(
                "Mật khẩu hiện tại không chính xác.",
                "INVALID_PASSWORD",
                400);
        }

        ValidatePasswordStrength(dto.NewPassword);

        if (dto.NewPassword != dto.ConfirmNewPassword)
        {
            throw new UserFriendlyException(
                "Mật khẩu xác nhận không khớp.",
                "PASSWORDS_DO_NOT_MATCH",
                400);
        }

        if (dto.NewPassword == dto.CurrentPassword)
        {
            throw new UserFriendlyException(
                "Mật khẩu mới không được trùng với mật khẩu hiện tại.",
                "PASSWORD_NOT_CHANGED",
                400);
        }

        user.ChangePassword(_passwordHasher.Hash(dto.NewPassword));
        await _db.SaveChangesAsync(ct);

        if (_auditLogService != null)
        {
            await _auditLogService.LogAsync(
                "ChangePassword",
                "User",
                user.Id.ToString(),
                details: "Người dùng đổi mật khẩu thành công.",
                ct: ct);
        }
    }

    public async Task ForgotPasswordAsync(
        ForgotPasswordRequestDto dto,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Email))
            return;

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

        var user = await _db.Users
            .FirstOrDefaultAsync(
                u => u.Email == normalizedEmail && u.Status == UserStatus.Active,
                ct);

        // Không tiết lộ email có tồn tại hay không.
        if (user is null)
            return;

        // Giới hạn tối đa 5 yêu cầu đặt lại mật khẩu trong 24 giờ.
        var since = DateTime.UtcNow.AddHours(-24);
        var sentCount = await _db.EmailVerifications
            .CountAsync(v =>
                v.UserId == user.Id
                && v.Purpose == EmailVerificationPurpose.PasswordReset
                && v.CreatedAt >= since, ct);

        if (sentCount >= MaxVerificationSendPerDay)
        {
            throw new UserFriendlyException(
                "Bạn đã yêu cầu gửi mã xác minh quá nhiều lần. Vui lòng thử lại sau 24 giờ.",
                "TOO_MANY_VERIFICATION_REQUESTS",
                429);
        }

        var code = GenerateVerificationCode();
        var codeHash = _passwordHasher.Hash(code);

        var verification = new EmailVerification(
            user.Id,
            codeHash,
            DateTime.UtcNow.AddMinutes(PasswordResetExpiryMinutes),
            EmailVerificationPurpose.PasswordReset);

        _db.EmailVerifications.Add(verification);
        await _db.SaveChangesAsync(ct);

        await _emailSender.SendPasswordResetAsync(user.Email, code, ct);
    }

    public async Task ResetPasswordAsync(
        ResetPasswordRequestDto dto,
        CancellationToken ct = default)
    {
        ValidatePasswordStrength(dto.NewPassword);

        if (dto.NewPassword != dto.ConfirmNewPassword)
        {
            throw new UserFriendlyException(
                "Mật khẩu xác nhận không khớp.",
                "PASSWORDS_DO_NOT_MATCH",
                400);
        }

        if (string.IsNullOrWhiteSpace(dto.Email))
        {
            throw new UserFriendlyException(
                "Email không được để trống.",
                "EMAIL_REQUIRED",
                400);
        }

        if (string.IsNullOrWhiteSpace(dto.VerificationCode))
        {
            throw new UserFriendlyException(
                "Mã xác minh không được để trống.",
                "CODE_REQUIRED",
                400);
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail, ct);

        if (user is null)
        {
            throw new UserFriendlyException(
                "Thông tin xác minh không hợp lệ.",
                "INVALID_VERIFICATION",
                400);
        }

        var verification = await _db.EmailVerifications
            .Where(v =>
                v.UserId == user.Id
                && v.Purpose == EmailVerificationPurpose.PasswordReset)
            .OrderByDescending(v => v.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (verification is null || !verification.IsValid)
        {
            throw new UserFriendlyException(
                "Mã xác minh đã hết hạn hoặc không hợp lệ. Vui lòng yêu cầu lại mã.",
                "VERIFICATION_EXPIRED",
                400);
        }

        if (!_passwordHasher.Verify(dto.VerificationCode, verification.TokenHash))
        {
            verification.RecordFailedAttempt();
            await _db.SaveChangesAsync(ct);

            throw new UserFriendlyException(
                "Mã xác minh không chính xác.",
                "INVALID_CODE",
                400);
        }

        verification.MarkAsUsed();
        user.ChangePassword(_passwordHasher.Hash(dto.NewPassword));

        await _db.SaveChangesAsync(ct);

        if (_auditLogService != null)
        {
            await _auditLogService.LogAsync(
                "ResetPassword",
                "User",
                user.Id.ToString(),
                details: "Đặt lại mật khẩu thành công qua mã OTP email.",
                ct: ct);
        }
    }

    // ─────────────────────────────────────────────────────────
    // Private helpers
    // ─────────────────────────────────────────────────────────

    private Guid GetCurrentUserId()
    {
        return _currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Người dùng chưa đăng nhập.");
    }

    private async Task ResendVerificationCodeInternalAsync(User user, CancellationToken ct)
    {
        // Kiểm tra giới hạn gửi: tối đa 5 lần trong 24 giờ
        var since = DateTime.UtcNow.AddHours(-24);
        var sentCount = await _db.EmailVerifications
            .CountAsync(v => v.UserId == user.Id
                && v.Purpose == EmailVerificationPurpose.EmailVerification
                && v.CreatedAt >= since, ct);

        if (sentCount >= MaxVerificationSendPerDay)
            throw new UserFriendlyException(
                "Bạn đã yêu cầu gửi mã xác minh quá nhiều lần. Vui lòng thử lại sau 24 giờ.",
                "TOO_MANY_VERIFICATION_REQUESTS",
                429);

        var code = GenerateVerificationCode();
        var codeHash = _passwordHasher.Hash(code);
        var verification = new EmailVerification(
            user.Id,
            codeHash,
            DateTime.UtcNow.AddHours(EmailVerificationExpiryHours),
            EmailVerificationPurpose.EmailVerification);
        _db.EmailVerifications.Add(verification);
        await _db.SaveChangesAsync(ct);

        await _emailSender.SendEmailVerificationAsync(user.Email, code, ct);
    }

    private static void ValidatePhoneNumber(string phoneNumber)
    {
        var trimmed = phoneNumber.Trim();
        if (trimmed.Length > 30 || !PhoneFormatRegex.IsMatch(trimmed))
        {
            throw new UserFriendlyException(
                "Số điện thoại không hợp lệ.",
                "INVALID_PHONE",
                400);
        }

        var digitCount = trimmed.Count(char.IsDigit);
        if (digitCount < 9 || digitCount > 15)
        {
            throw new UserFriendlyException(
                "Số điện thoại không hợp lệ.",
                "INVALID_PHONE",
                400);
        }
    }

    private static void ValidatePasswordStrength(string password)
    {
        var hasMinLength = !string.IsNullOrWhiteSpace(password) && password.Length >= 8;
        var hasUpper = hasMinLength && password.Any(ch => ch is >= 'A' and <= 'Z');
        var hasLower = hasMinLength && password.Any(ch => ch is >= 'a' and <= 'z');
        var hasDigit = hasMinLength && password.Any(ch => ch is >= '0' and <= '9');
        var hasSpecial = hasMinLength && password.Any(ch =>
            ch is not ((>= 'A' and <= 'Z') or (>= 'a' and <= 'z') or (>= '0' and <= '9')));

        if (!hasMinLength || !hasUpper || !hasLower || !hasDigit || !hasSpecial)
        {
            throw new UserFriendlyException(
                "Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ in hoa, chữ in thường, chữ số và ký tự đặc biệt.",
                "WEAK_PASSWORD",
                400);
        }
    }

    private static string GenerateVerificationCode()
    {
        var number = RandomNumberGenerator.GetInt32(0, VerificationCodeLengthPow);
        return number.ToString("D6");
    }

    private static UserProfileDto MapToUserProfileDto(User user, IReadOnlyList<string> roles)
    {
        return new UserProfileDto
        {
            Id = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            Organization = user.Organization,
            Country = user.Country,
            AcademicTitle = user.AcademicTitle,
            Department = user.Department,
            PhoneNumber = user.PhoneNumber,
            Orcid = user.Orcid,
            ResearchFields = user.ResearchFields,
            ProfileUrl = user.ProfileUrl,
            AvatarUrl = user.AvatarUrl,
            AcademicProofFileName = user.AcademicProofFileName,
            HasAcademicProof = !string.IsNullOrWhiteSpace(user.AcademicProofFilePath),
            Status = user.Status,
            EmailVerifiedAt = user.EmailVerifiedAt,
            LastLoginAt = user.LastLoginAt,
            Roles = roles
        };
    }

    private static ReviewerRequestDto MapToReviewerRequestDto(
        ReviewerRequest request,
        User user)
    {
        return new ReviewerRequestDto
        {
            Id = request.Id,
            UserId = request.UserId,
            FullName = user.FullName,
            Email = user.Email,
            Institution = request.Institution,
            Expertise = request.Expertise,
            AcademicProofFileName = user.AcademicProofFileName,
            HasAcademicProof = !string.IsNullOrWhiteSpace(user.AcademicProofFilePath),
            Status = request.Status,
            ReviewedBy = request.ReviewedBy,
            ReviewedAt = request.ReviewedAt,
            RejectionReason = request.RejectionReason,
            CreatedAt = request.CreatedAt
        };
    }
}
