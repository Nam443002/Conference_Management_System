using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Infrastructure.Email;
using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.API.IntegrationTests;

public class EmailSenderDependencyTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public EmailSenderDependencyTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public void EmailSender_IsRegistered()
    {
        using var scope = _factory.Services.CreateScope();
        var service = scope.ServiceProvider.GetRequiredService<IEmailSender>();
        Assert.IsType<DevelopmentEmailSender>(service);
    }
}
