using ConferenceAI.Core.Infrastructure.Email;
using Microsoft.Extensions.Logging.Abstractions;

namespace ConferenceAI.Infrastructure.Tests;

public class DevelopmentEmailSenderTests
{
    private readonly DevelopmentEmailSender _sender =
        new(
            NullLogger<DevelopmentEmailSender>.Instance);

    [Fact]
    public async Task SendEmailVerificationAsync_ValidInput_Completes()
    {
        var exception = await Record.ExceptionAsync(
            () => _sender.SendEmailVerificationAsync(
                "author@example.com",
                "verification-token"));

        Assert.Null(exception);
    }

    [Fact]
    public async Task SendEmailVerificationAsync_EmptyEmail_ThrowsException()
    {
        await Assert.ThrowsAsync<ArgumentException>(
            () => _sender.SendEmailVerificationAsync(
                string.Empty,
                "verification-token"));
    }

    [Fact]
    public async Task SendEmailVerificationAsync_EmptyToken_ThrowsException()
    {
        await Assert.ThrowsAsync<ArgumentException>(
            () => _sender.SendEmailVerificationAsync(
                "author@example.com",
                string.Empty));
    }
}