using System.Net;
using System.Net.Mail;
using ConferenceAI.Core.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace ConferenceAI.Core.Infrastructure.Email;

public sealed class EmailSender : IEmailSender
{
    private readonly ILogger<EmailSender> _logger;
    private readonly IConfiguration _configuration;
    private readonly IHostEnvironment _environment;

    public EmailSender(
        ILogger<EmailSender> logger,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        _logger = logger;
        _configuration = configuration;
        _environment = environment;
    }

    public async Task SendEmailVerificationAsync(
        string email,
        string verificationToken,
        CancellationToken cancellationToken)
    {
        var smtpHost = _configuration["Smtp:Host"];

        if (!string.IsNullOrWhiteSpace(smtpHost))
        {
            await SendViaSmtpAsync(
                email,
                verificationToken,
                smtpHost,
                cancellationToken);

            return;
        }

        // SMTP chưa được cấu hình.
        if (_environment.IsDevelopment())
        {
            // Môi trường Development: log token để tiện kiểm thử thủ công.
            _logger.LogInformation(
                "[DEV] Verification token for {Email}: {Token}",
                email,
                verificationToken);
        }
        else
        {
            // Môi trường không phải Development: tuyệt đối không log token.
            _logger.LogWarning(
                "SMTP chưa được cấu hình. " +
                "Email xác minh không thể gửi tới {Email}. " +
                "Hãy cấu hình 'Smtp:Host' trong appsettings hoặc biến môi trường.",
                email);
        }
    }

    public async Task SendPasswordResetAsync(
        string email,
        string resetCode,
        CancellationToken cancellationToken = default)
    {
        var smtpHost = _configuration["Smtp:Host"];

        if (!string.IsNullOrWhiteSpace(smtpHost))
        {
            var port = int.TryParse(_configuration["Smtp:Port"], out var p)
                ? p
                : 587;
            var username = _configuration["Smtp:Username"] ?? string.Empty;
            var password = _configuration["Smtp:Password"] ?? string.Empty;
            var fromEmail = _configuration["Smtp:From"]
                ?? "noreply@conference.ai";

            var subject = "Yêu cầu đặt lại mật khẩu ConferenceAI";
            var body =
                $"Mã xác nhận đặt lại mật khẩu của bạn là: {resetCode}\r\n\r\n" +
                "Mã này có hiệu lực trong 15 phút. Tuyệt đối không chia sẻ mã này cho bất kỳ ai.";

            using var client = new SmtpClient(smtpHost, port)
            {
                EnableSsl = true,
                Credentials = new NetworkCredential(username, password)
            };

            using var message = new MailMessage(
                from: fromEmail,
                to: email,
                subject: subject,
                body: body);

            await client.SendMailAsync(message, cancellationToken);

            _logger.LogInformation(
                "Password reset email sent to {Email}.",
                email);

            return;
        }

        if (_environment.IsDevelopment())
        {
            _logger.LogInformation(
                "[DEV] Password reset code for {Email}: {Code}",
                email,
                resetCode);
        }
        else
        {
            _logger.LogWarning(
                "SMTP chưa được cấu hình. Email đặt lại mật khẩu không thể gửi tới {Email}.",
                email);
        }
    }

    private async Task SendViaSmtpAsync(
        string toEmail,
        string verificationToken,
        string smtpHost,
        CancellationToken cancellationToken)
    {
        var port = int.TryParse(_configuration["Smtp:Port"], out var p)
            ? p
            : 587;
        var username = _configuration["Smtp:Username"] ?? string.Empty;
        var password = _configuration["Smtp:Password"] ?? string.Empty;
        var fromEmail = _configuration["Smtp:From"]
            ?? "noreply@conference.ai";

        var subject = "Xác minh tài khoản ConferenceAI";
        var body =
            $"Mã xác minh của bạn là: {verificationToken}\r\n\r\n" +
            "Mã có hiệu lực trong 24 giờ.";

        using var client = new SmtpClient(smtpHost, port)
        {
            EnableSsl = true,
            Credentials = new NetworkCredential(username, password)
        };

        using var message = new MailMessage(
            from: fromEmail,
            to: toEmail,
            subject: subject,
            body: body);

        await client.SendMailAsync(message, cancellationToken);

        _logger.LogInformation(
            "Verification email sent to {Email}.",
            toEmail);
    }
}

