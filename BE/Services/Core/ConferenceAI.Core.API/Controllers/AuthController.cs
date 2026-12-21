using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Application.Identity.DTOs;
using ConferenceAI.Core.Application.Identity.Services;
using ConferenceAI.Core.Infrastructure.FileStorage;
using ConferenceAI.WebAPIBase.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace ConferenceAI.Core.API.Controllers;

[Route("api/auth")]
public class AuthController : ApiControllerBase
{
    private const long MaxAvatarSizeBytes = 5 * 1024 * 1024;
    private const long MaxAcademicProofSizeBytes = 10 * 1024 * 1024;
    private const string AvatarRoutePrefix = "/api/auth/avatars/";
    private const string AvatarsFolderName = "avatars";
    private const string AcademicProofsFolderName = "academic-proofs";

    private static readonly Dictionary<string, string> AllowedAvatarMimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".png"] = "image/png",
        [".webp"] = "image/webp"
    };

    private static readonly Dictionary<string, string> AllowedAcademicProofMimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = "application/pdf",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".png"] = "image/png"
    };

    private readonly IIdentityService _identityService;
    private readonly ICurrentUserService _currentUserService;
    private readonly FileStorageOptions _fileStorageOptions;
    private readonly IHostEnvironment _hostEnvironment;

    public AuthController(
        IIdentityService identityService,
        ICurrentUserService currentUserService,
        IOptions<FileStorageOptions> fileStorageOptions,
        IHostEnvironment hostEnvironment)
    {
        _identityService = identityService;
        _currentUserService = currentUserService;
        _fileStorageOptions = fileStorageOptions.Value;
        _hostEnvironment = hostEnvironment;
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
    /// Đổi mật khẩu của tài khoản đang đăng nhập.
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
    /// Yêu cầu gửi mã OTP đặt lại mật khẩu qua email.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(
        [FromBody] ForgotPasswordRequestDto dto,
        CancellationToken cancellationToken)
    {
        await _identityService.ForgotPasswordAsync(dto, cancellationToken);
        return Success<object?>(
            null,
            "Nếu email tồn tại trong hệ thống, mã đặt lại mật khẩu sẽ được gửi.");
    }

    /// <summary>
    /// Đặt lại mật khẩu bằng mã OTP email.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(
        [FromBody] ResetPasswordRequestDto dto,
        CancellationToken cancellationToken)
    {
        await _identityService.ResetPasswordAsync(dto, cancellationToken);
        return Success<object?>(null, "Đặt lại mật khẩu thành công.");
    }

    /// <summary>
    /// Tải lên hoặc thay đổi ảnh đại diện tài khoản.
    /// </summary>
    [Authorize]
    [HttpPost("avatar")]
    [RequestSizeLimit(MaxAvatarSizeBytes + 1024 * 1024)]
    public async Task<IActionResult> UploadAvatar(
        IFormFile? file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length <= 0)
        {
            throw new UserFriendlyException(
                "Vui lòng chọn tệp ảnh đại diện hợp lệ.",
                "AVATAR_FILE_REQUIRED",
                StatusCodes.Status400BadRequest);
        }

        if (file.Length > MaxAvatarSizeBytes)
        {
            throw new UserFriendlyException(
                "Kích thước ảnh đại diện tối đa là 5MB.",
                "AVATAR_TOO_LARGE",
                StatusCodes.Status400BadRequest);
        }

        var extension = Path.GetExtension(file.FileName)?.ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(extension) || !AllowedAvatarMimeTypes.TryGetValue(extension, out var expectedMime))
        {
            throw new UserFriendlyException(
                "Chỉ chấp nhận định dạng ảnh .jpg, .jpeg, .png hoặc .webp.",
                "AVATAR_INVALID_FORMAT",
                StatusCodes.Status400BadRequest);
        }

        var normalizedContentType = string.Equals(file.ContentType, "image/jpg", StringComparison.OrdinalIgnoreCase)
            ? "image/jpeg"
            : file.ContentType;

        if (!string.Equals(normalizedContentType, expectedMime, StringComparison.OrdinalIgnoreCase))
        {
            throw new UserFriendlyException(
                "Loại tệp ảnh không hợp lệ.",
                "AVATAR_INVALID_CONTENT_TYPE",
                StatusCodes.Status400BadRequest);
        }

        var userId = _currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Người dùng chưa đăng nhập.");

        var avatarDir = GetStorageSubDirectory(AvatarsFolderName);
        var fileName = $"{userId:D}_{Guid.NewGuid():N}{extension}";
        var targetPath = Path.Combine(avatarDir, fileName);

        await using (var uploadStream = file.OpenReadStream())
        {
            var (header, bytesRead) = await ReadAndValidateSignatureAsync(
                uploadStream,
                extension,
                "AVATAR_INVALID_SIGNATURE",
                "Nội dung tệp ảnh không đúng định dạng JPG, PNG hoặc WEBP.",
                cancellationToken);

            await SaveValidatedStreamAsync(targetPath, header, bytesRead, uploadStream, cancellationToken);
        }

        var avatarUrl = $"{AvatarRoutePrefix}{fileName}";
        try
        {
            var previousAvatarUrl = await _identityService.UpdateAvatarAsync(avatarUrl, cancellationToken);
            TryDeleteAvatarFile(previousAvatarUrl, avatarDir);
        }
        catch
        {
            TryDeletePhysicalFile(targetPath);
            throw;
        }

        return Success(new { avatarUrl }, "Cập nhật ảnh đại diện thành công.");
    }

    /// <summary>
    /// Xóa ảnh đại diện tài khoản hiện tại.
    /// </summary>
    [Authorize]
    [HttpDelete("avatar")]
    public async Task<IActionResult> DeleteAvatar(CancellationToken cancellationToken)
    {
        var previousAvatarUrl = await _identityService.UpdateAvatarAsync(null, cancellationToken);
        TryDeleteAvatarFile(previousAvatarUrl, GetStorageSubDirectory(AvatarsFolderName));
        return Success<object?>(null, "Đã xóa ảnh đại diện.");
    }

    /// <summary>
    /// Trả về tệp ảnh đại diện theo tên tệp.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("avatars/{fileName}")]
    public IActionResult GetAvatar(string fileName)
    {
        var avatarDir = GetStorageSubDirectory(AvatarsFolderName);
        var fullPath = ResolveSafeFilePath(fileName, avatarDir);
        if (fullPath is null)
        {
            return NotFound();
        }

        var extension = Path.GetExtension(fileName);
        if (string.IsNullOrWhiteSpace(extension) || !AllowedAvatarMimeTypes.TryGetValue(extension, out var mimeType))
        {
            return NotFound();
        }

        if (!System.IO.File.Exists(fullPath))
        {
            return NotFound();
        }

        return PhysicalFile(fullPath, mimeType);
    }

    /// <summary>
    /// Tải lên tài liệu minh chứng học vị (PDF, JPG, PNG tối đa 10MB).
    /// </summary>
    [Authorize]
    [HttpPost("academic-proof")]
    [RequestSizeLimit(MaxAcademicProofSizeBytes + 1024 * 1024)]
    public async Task<IActionResult> UploadAcademicProof(
        IFormFile? file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length <= 0)
        {
            throw new UserFriendlyException(
                "Vui lòng đính kèm tệp tài liệu minh chứng học vị.",
                "ACADEMIC_PROOF_FILE_REQUIRED",
                StatusCodes.Status400BadRequest);
        }

        if (file.Length > MaxAcademicProofSizeBytes)
        {
            throw new UserFriendlyException(
                "Dung lượng tài liệu minh chứng tối đa là 10MB.",
                "ACADEMIC_PROOF_TOO_LARGE",
                StatusCodes.Status400BadRequest);
        }

        var extension = Path.GetExtension(file.FileName)?.ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(extension) || !AllowedAcademicProofMimeTypes.TryGetValue(extension, out var expectedMime))
        {
            throw new UserFriendlyException(
                "Chỉ chấp nhận định dạng PDF, JPG, JPEG hoặc PNG.",
                "ACADEMIC_PROOF_INVALID_FORMAT",
                StatusCodes.Status400BadRequest);
        }

        var normalizedContentType = string.Equals(file.ContentType, "image/jpg", StringComparison.OrdinalIgnoreCase)
            ? "image/jpeg"
            : file.ContentType;

        if (!string.IsNullOrWhiteSpace(normalizedContentType)
            && !string.Equals(normalizedContentType, expectedMime, StringComparison.OrdinalIgnoreCase))
        {
            throw new UserFriendlyException(
                "Loại tệp minh chứng không hợp lệ.",
                "ACADEMIC_PROOF_INVALID_CONTENT_TYPE",
                StatusCodes.Status400BadRequest);
        }

        var userId = _currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Người dùng chưa đăng nhập.");

        var safeOriginalName = Path.GetFileName(file.FileName);
        if (string.IsNullOrWhiteSpace(safeOriginalName))
        {
            safeOriginalName = $"academic_proof{extension}";
        }
        else if (safeOriginalName.Length > 255)
        {
            safeOriginalName = safeOriginalName[^255..];
        }

        var proofDir = GetStorageSubDirectory(AcademicProofsFolderName);
        var storedFileName = $"{userId:D}_{Guid.NewGuid():N}{extension}";
        var targetPath = Path.Combine(proofDir, storedFileName);

        await using (var uploadStream = file.OpenReadStream())
        {
            var (header, bytesRead) = await ReadAndValidateSignatureAsync(
                uploadStream,
                extension,
                "ACADEMIC_PROOF_INVALID_SIGNATURE",
                "Nội dung tệp không đúng định dạng PDF, JPG hoặc PNG.",
                cancellationToken);

            await SaveValidatedStreamAsync(targetPath, header, bytesRead, uploadStream, cancellationToken);
        }

        try
        {
            var previousFilePath = await _identityService.UpdateAcademicProofAsync(
                safeOriginalName,
                storedFileName,
                cancellationToken);

            var oldFullPath = ResolveSafeFilePath(previousFilePath, proofDir);
            if (oldFullPath is not null)
            {
                TryDeletePhysicalFile(oldFullPath);
            }
        }
        catch
        {
            TryDeletePhysicalFile(targetPath);
            throw;
        }

        return Success(
            new
            {
                academicProofFileName = safeOriginalName,
                hasAcademicProof = true
            },
            "Tải lên tài liệu minh chứng học vị thành công.");
    }

    /// <summary>
    /// Xóa tài liệu minh chứng học vị của tài khoản hiện tại.
    /// </summary>
    [Authorize]
    [HttpDelete("academic-proof")]
    public async Task<IActionResult> DeleteAcademicProof(CancellationToken cancellationToken)
    {
        var previousFilePath = await _identityService.UpdateAcademicProofAsync(null, null, cancellationToken);
        var proofDir = GetStorageSubDirectory(AcademicProofsFolderName);
        var oldFullPath = ResolveSafeFilePath(previousFilePath, proofDir);
        if (oldFullPath is not null)
        {
            TryDeletePhysicalFile(oldFullPath);
        }

        return Success<object?>(null, "Đã xóa tài liệu minh chứng học vị.");
    }

    /// <summary>
    /// Tải hoặc xem tài liệu minh chứng học vị (chỉ chính chủ, Administrator hoặc Organizer).
    /// </summary>
    [Authorize]
    [HttpGet("academic-proof/{userId:guid}")]
    public async Task<IActionResult> GetAcademicProof(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var currentUserId = _currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Người dùng chưa đăng nhập.");

        var hasAccess = currentUserId == userId
            || _currentUserService.IsInRole(RoleNames.Administrator)
            || _currentUserService.IsInRole(RoleNames.Organizer);

        if (!hasAccess)
        {
            throw new UserFriendlyException(
                "Bạn không có quyền truy cập tài liệu minh chứng học vị của người dùng này.",
                "FORBIDDEN",
                StatusCodes.Status403Forbidden);
        }

        var fileInfo = await _identityService.GetAcademicProofFileInfoAsync(userId, cancellationToken)
            ?? throw new UserFriendlyException(
                "Không tìm thấy tài liệu minh chứng học vị.",
                "ACADEMIC_PROOF_NOT_FOUND",
                StatusCodes.Status404NotFound);

        var proofDir = GetStorageSubDirectory(AcademicProofsFolderName);
        var fullPath = ResolveSafeFilePath(fileInfo.FilePath, proofDir);
        if (fullPath is null || !System.IO.File.Exists(fullPath))
        {
            throw new UserFriendlyException(
                "Tệp tài liệu minh chứng không tồn tại trên hệ thống.",
                "ACADEMIC_PROOF_NOT_FOUND",
                StatusCodes.Status404NotFound);
        }

        var extension = Path.GetExtension(fileInfo.FilePath);
        if (string.IsNullOrWhiteSpace(extension) || !AllowedAcademicProofMimeTypes.TryGetValue(extension, out var mimeType))
        {
            throw new UserFriendlyException(
                "Định dạng tệp minh chứng không hợp lệ.",
                "ACADEMIC_PROOF_INVALID_FORMAT",
                StatusCodes.Status400BadRequest);
        }

        return PhysicalFile(fullPath, mimeType);
    }

    private string GetStorageSubDirectory(string folderName)
    {
        var storageRoot = Path.IsPathRooted(_fileStorageOptions.RootPath)
            ? _fileStorageOptions.RootPath
            : Path.Combine(_hostEnvironment.ContentRootPath, _fileStorageOptions.RootPath);

        var subDirectory = Path.GetFullPath(Path.Combine(storageRoot, folderName));
        Directory.CreateDirectory(subDirectory);
        return subDirectory;
    }

    private static string? ResolveSafeFilePath(string? storedFileName, string directory)
    {
        if (string.IsNullOrWhiteSpace(storedFileName)
            || !string.Equals(Path.GetFileName(storedFileName), storedFileName, StringComparison.Ordinal)
            || storedFileName.Contains("..", StringComparison.Ordinal))
        {
            return null;
        }

        var fullPath = Path.GetFullPath(Path.Combine(directory, storedFileName));
        return fullPath.StartsWith(directory + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)
            ? fullPath
            : null;
    }

    private static async Task<(byte[] Header, int BytesRead)> ReadAndValidateSignatureAsync(
        Stream stream,
        string extension,
        string errorCode,
        string errorMessage,
        CancellationToken cancellationToken)
    {
        var header = new byte[12];
        var bytesRead = await stream.ReadAsync(header.AsMemory(0, header.Length), cancellationToken);

        var isValid = extension switch
        {
            ".pdf" => bytesRead >= 5
                && header[0] == (byte)'%' && header[1] == (byte)'P' && header[2] == (byte)'D'
                && header[3] == (byte)'F' && header[4] == (byte)'-',
            ".jpg" or ".jpeg" => bytesRead >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
            ".png" => bytesRead >= 8
                && header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47
                && header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A,
            ".webp" => bytesRead >= 12
                && header[0] == (byte)'R' && header[1] == (byte)'I' && header[2] == (byte)'F' && header[3] == (byte)'F'
                && header[8] == (byte)'W' && header[9] == (byte)'E' && header[10] == (byte)'B' && header[11] == (byte)'P',
            _ => false
        };

        if (!isValid)
        {
            throw new UserFriendlyException(
                errorMessage,
                errorCode,
                StatusCodes.Status400BadRequest);
        }

        return (header, bytesRead);
    }

    private static async Task SaveValidatedStreamAsync(
        string targetPath,
        byte[] header,
        int bytesRead,
        Stream uploadStream,
        CancellationToken cancellationToken)
    {
        await using var outputStream = new FileStream(
            targetPath,
            FileMode.CreateNew,
            FileAccess.Write,
            FileShare.None,
            bufferSize: 81920,
            FileOptions.Asynchronous | FileOptions.SequentialScan);

        await outputStream.WriteAsync(header.AsMemory(0, bytesRead), cancellationToken);
        await uploadStream.CopyToAsync(outputStream, cancellationToken);
    }

    private static void TryDeleteAvatarFile(string? avatarUrl, string avatarDir)
    {
        if (string.IsNullOrWhiteSpace(avatarUrl) || !avatarUrl.StartsWith(AvatarRoutePrefix, StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var fileName = avatarUrl[AvatarRoutePrefix.Length..];
        var fullPath = ResolveSafeFilePath(fileName, avatarDir);
        if (fullPath is not null)
        {
            TryDeletePhysicalFile(fullPath);
        }
    }

    private static void TryDeletePhysicalFile(string path)
    {
        try
        {
            if (System.IO.File.Exists(path))
            {
                System.IO.File.Delete(path);
            }
        }
        catch
        {
            // Bỏ qua lỗi xóa file cũ để không làm gián đoạn thao tác người dùng.
        }
    }
}
