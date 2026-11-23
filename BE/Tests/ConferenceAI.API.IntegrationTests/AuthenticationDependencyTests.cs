using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Infrastructure.Authentication;
using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.API.IntegrationTests;

public class AuthenticationDependencyTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public AuthenticationDependencyTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public void AuthenticationServices_AreRegistered()
    {
        using var scope = _factory.Services.CreateScope();

        var tokenService = scope.ServiceProvider.GetRequiredService<ITokenService>();
        var currentUserService = scope.ServiceProvider.GetRequiredService<ICurrentUserService>();

        Assert.IsType<JwtTokenService>(tokenService);
        Assert.IsType<CurrentUserService>(currentUserService);
    }
}
