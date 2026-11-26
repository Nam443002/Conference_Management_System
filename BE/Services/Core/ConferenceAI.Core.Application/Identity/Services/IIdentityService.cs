using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Identity.DTOs;

namespace ConferenceAI.Core.Application.Identity.Services;

public interface IIdentityService
{
    // UC-11: Đăng ký tài khoản
    Task RegisterAsync(RegisterRequestDto dto, CancellationToken ct = default);

    // UC-11: Xác minh email
    Task VerifyEmailAsync(VerifyEmailRequestDto dto, CancellationToken ct = default);

    // UC-11: Gửi lại mã xác minh
    Task ResendVerificationCodeAsync(ResendVerificationRequestDto dto, CancellationToken ct = default);

    // UC-01: Đăng nhập
    Task<LoginResponseDto> LoginAsync(LoginRequestDto dto, CancellationToken ct = default);

    // UC-11: Lấy hồ sơ người dùng hiện tại
    Task<UserProfileDto> GetCurrentUserProfileAsync(CancellationToken ct = default);

    // UC-11: Cập nhật hồ sơ
    Task<UserProfileDto> UpdateProfileAsync(UpdateProfileRequestDto dto, CancellationToken ct = default);

    // UC-12: Gửi yêu cầu trở thành Người phản biện
    Task<ReviewerRequestDto> CreateReviewerRequestAsync(CreateReviewerRequestDto dto, CancellationToken ct = default);

    // UC-12: Xem yêu cầu của bản thân
    Task<IReadOnlyList<ReviewerRequestDto>> GetMyReviewerRequestsAsync(CancellationToken ct = default);

    // UC-12: Ban tổ chức xem danh sách yêu cầu
    Task<IReadOnlyList<ReviewerRequestDto>> GetReviewerRequestsAsync(ReviewerRequestStatus? status, CancellationToken ct = default);

    // UC-12: Phê duyệt yêu cầu
    Task ApproveReviewerRequestAsync(Guid requestId, CancellationToken ct = default);

    // UC-12: Từ chối yêu cầu
    Task RejectReviewerRequestAsync(Guid requestId, RejectReviewerRequestDto dto, CancellationToken ct = default);

    // Tài khoản: Đổi mật khẩu
    Task ChangePasswordAsync(ChangePasswordRequestDto dto, CancellationToken ct = default);

    // Tài khoản: Yêu cầu đặt lại mật khẩu
    Task ForgotPasswordAsync(ForgotPasswordRequestDto dto, CancellationToken ct = default);

    // Tài khoản: Đặt lại mật khẩu bằng mã OTP
    Task ResetPasswordAsync(ResetPasswordRequestDto dto, CancellationToken ct = default);

    // Quản trị: Lấy thông tin một tài khoản
    Task<UserProfileDto> GetUserByIdAsync(Guid userId, CancellationToken ct = default);

    // Quản trị: Cập nhật vai trò tài khoản
    Task UpdateUserRolesAsync(Guid userId, UpdateUserRolesRequestDto dto, CancellationToken ct = default);

    // Quản trị: Lấy danh sách tài khoản
    Task<IReadOnlyList<UserProfileDto>> GetAllUsersAsync(CancellationToken ct = default);

    // Quản trị: Khóa tài khoản
    Task LockUserAsync(Guid userId, CancellationToken ct = default);

    // Quản trị: Mở khóa tài khoản
    Task UnlockUserAsync(Guid userId, CancellationToken ct = default);
}

