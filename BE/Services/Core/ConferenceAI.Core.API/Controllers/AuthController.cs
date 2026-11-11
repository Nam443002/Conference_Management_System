using ConferenceAI.Core.Application.Identity.DTOs;
using ConferenceAI.Core.Application.Identity.Services;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ConferenceAI.Core.API.Controllers;

[Route("api/auth")]
public class AuthController : ApiControllerBase
{
    private readonly IIdentityService _identityService;

    public AuthController(IIdentityService identityService)
    {
        _identityService = identityService;
    }

    /// <summary>
    /// UC-11: Đăng ký tài khoản mới.
    /// </summary>
    [HttpPost("register")]
    public async Task<IActionResult> Register(
        [FromBody] RegisterRequestDto dto,
        CancellationToken cancellationToken)
    {
        await _identityService.RegisterAsync(dto, cancellationToken);
        return Success<object?>(
            null,
            "Đăng ký thành công. Vui lòng kiểm tra email để xác minh tài khoản.");
    }

    /// <summary>
    /// UC-11: Xác minh email bằng mã 6 chữ số.
    /// </summary>
    [HttpPost("verify-email")]
    public async Task<IActionResult> VerifyEmail(
        [FromBody] VerifyEmailRequestDto dto,
        CancellationToken cancellationToken)
    {
        await _identityService.VerifyEmailAsync(dto, cancellationToken);
        return Success<object?>(null, "Xác minh email thành công.");
    }

    /// <summary>
    /// UC-11: Gửi lại mã xác minh.
    /// </summary>
    [HttpPost("resend-verification")]
    public async Task<IActionResult> ResendVerification(
        [FromBody] ResendVerificationRequestDto dto,
        CancellationToken cancellationToken)
    {
        await _identityService.ResendVerificationCodeAsync(dto, cancellationToken);
        return Success<object?>(null, "Mã xác minh đã được gửi lại. Vui lòng kiểm tra email.");
    }

    /// <summary>
    /// UC-01: Đăng nhập và nhận Access Token.
    /// </summary>
    [HttpPost("login")]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequestDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _identityService.LoginAsync(dto, cancellationToken);
        return Success(result, "Đăng nhập thành công.");
    }

    /// <summary>
    /// UC-11: Lấy hồ sơ người dùng hiện tại.
    /// </summary>
    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> GetMe(CancellationToken cancellationToken)
    {
        var profile = await _identityService.GetCurrentUserProfileAsync(cancellationToken);
        return Success(profile);
    }

    /// <summary>
    /// UC-11: Cập nhật hồ sơ người dùng.
    /// </summary>
    [Authorize]
    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile(
        [FromBody] UpdateProfileRequestDto dto,
        CancellationToken cancellationToken)
    {
        var profile = await _identityService.UpdateProfileAsync(dto, cancellationToken);
        return Success(profile, "Cập nhật hồ sơ thành công.");
    }

    /// <summary>
    /// Đổi mật khẩu người dùng hiện tại.
    /// </summary>
    [Authorize]
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(
        [FromBody] ChangePasswordRequestDto dto,
        CancellationToken cancellationToken)
    {
        await _identityService.ChangePasswordAsync(dto, cancellationToken);
        return Success<object?>(null, "Đổi mật khẩu thành công.");
    }

    /// <summary>
    /// Yêu cầu gửi mã xác nhận quên mật khẩu qua email.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(
        [FromBody] ForgotPasswordRequestDto dto,
        CancellationToken cancellationToken)
    {
        await _identityService.ForgotPasswordAsync(dto, cancellationToken);
        return Success<object?>(null, "Nếu email tồn tại trong hệ thống, mã xác nhận đã được gửi.");
    }

    /// <summary>
    /// Đặt lại mật khẩu mới bằng mã xác nhận OTP.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(
        [FromBody] ResetPasswordRequestDto dto,
        CancellationToken cancellationToken)
    {
        await _identityService.ResetPasswordAsync(dto, cancellationToken);
        return Success<object?>(null, "Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.");
    }
}

