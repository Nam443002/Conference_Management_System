namespace ConferenceAI.Core.Application.Common.Interfaces;

public interface IEmailSender
{
    Task SendEmailVerificationAsync(
        string email,
        string verificationToken,
        CancellationToken cancellationToken = default);

    Task SendPasswordResetAsync(
        string email,
        string resetCode,
        CancellationToken cancellationToken = default);
}
