using ConferenceAI.Core.Application.Common.Interfaces;
using Microsoft.Extensions.Logging;

namespace ConferenceAI.Core.Infrastructure.Email;

public sealed class DevelopmentEmailSender : IEmailSender
{
    private readonly ILogger<DevelopmentEmailSender> _logger;

    public DevelopmentEmailSender(
        ILogger<DevelopmentEmailSender> logger)
    {
        _logger = logger;
    }

    public Task SendEmailVerificationAsync(
        string email,
        string verificationToken,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            throw new ArgumentException(
                "Email không được để trống.",
                nameof(email));
        }

        if (string.IsNullOrWhiteSpace(verificationToken))
        {
            throw new ArgumentException(
                "Mã xác minh không được để trống.",
                nameof(verificationToken));
        }

        _logger.LogInformation(
            "Development verification email for {Email}. Token: {Token}",
            email,
            verificationToken);

        return Task.CompletedTask;
    }
}