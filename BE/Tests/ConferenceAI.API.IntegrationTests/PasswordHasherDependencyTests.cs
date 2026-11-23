using ConferenceAI.Utilities.Security;
using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.API.IntegrationTests;

public class PasswordHasherDependencyTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public PasswordHasherDependencyTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public void PasswordHasherService_IsRegistered()
    {
        using var scope = _factory.Services.CreateScope();
        var service = scope.ServiceProvider.GetService<IPasswordHasherService>();
        Assert.NotNull(service);
        Assert.IsType<PasswordHasherService>(service);
    }
}
