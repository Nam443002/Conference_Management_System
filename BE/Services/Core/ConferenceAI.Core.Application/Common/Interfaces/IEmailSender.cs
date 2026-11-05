namespace ConferenceAI.Core.Application.Common.Interfaces;

public interface IEmailSender
{
    Task SendEmailVerificationAsync(
        string email,
        string verificationToken,
        CancellationToken cancellationToken);
}