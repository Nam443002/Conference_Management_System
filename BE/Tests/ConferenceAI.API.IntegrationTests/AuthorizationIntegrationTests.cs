using ConferenceAI.Constants.Authorization;
using System.Net;

namespace ConferenceAI.API.IntegrationTests;

public class AuthorizationIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public AuthorizationIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task GetUsers_WithoutToken_ReturnsUnauthorized()
    {
        using var client = _factory.CreateClient();
        var response = await client.GetAsync("/api/users");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task GetUsers_WithAuthorRole_ReturnsForbidden()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author });
        var response = await client.GetAsync("/api/users");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task GetUsers_WithReviewerRole_ReturnsForbidden()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Reviewer });
        var response = await client.GetAsync("/api/users");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}
