using ConferenceAI.Constants.Authorization;
using System.Net;
using System.Net.Http.Json;

namespace ConferenceAI.API.IntegrationTests;

public class RoleAuthorizationIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public RoleAuthorizationIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Theory]
    [InlineData("POST", "/api/conferences")]
    [InlineData("GET", "/api/conferences/dashboard-summary")]
    [InlineData("GET", "/api/users")]
    [InlineData("GET", "/api/users/dashboard-summary")]
    [InlineData("GET", "/api/audit-logs")]
    [InlineData("GET", "/api/reviewer-requests")]
    public async Task ProtectedEndpoints_WithoutToken_ReturnUnauthorized(string method, string url)
    {
        using var client = _factory.CreateClient();
        var request = new HttpRequestMessage(new HttpMethod(method), url);
        if (method == "POST")
        {
            request.Content = JsonContent.Create(new { });
        }

        var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("POST", "/api/conferences")]
    [InlineData("GET", "/api/conferences/dashboard-summary")]
    [InlineData("GET", "/api/users")]
    [InlineData("GET", "/api/users/dashboard-summary")]
    [InlineData("GET", "/api/audit-logs")]
    [InlineData("GET", "/api/reviewer-requests")]
    public async Task AdminOrOrganizerEndpoints_WithAuthorRole_ReturnForbidden(string method, string url)
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author });
        var request = new HttpRequestMessage(new HttpMethod(method), url);
        if (method == "POST")
        {
            request.Content = JsonContent.Create(new { });
        }

        var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [PostgresOnlyFact]
    [Trait("Category", "PostgresOnly")]
    public async Task AuditLogs_WithOrganizerRole_ReturnsForbiddenForGlobal_AndOkForConference()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer });

        var globalResp = await client.GetAsync("/api/audit-logs");
        Assert.Equal(HttpStatusCode.Forbidden, globalResp.StatusCode);

        var confResp = await client.GetAsync($"/api/audit-logs/conferences/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.OK, confResp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(confResp);
        Assert.True(body.Success);
    }

    [PostgresOnlyTheory]
    [Trait("Category", "PostgresOnly")]
    [InlineData("/api/conferences/dashboard-summary")]
    [InlineData("/api/users")]
    [InlineData("/api/users/dashboard-summary")]
    [InlineData("/api/audit-logs")]
    [InlineData("/api/reviewer-requests")]
    public async Task AdminEndpoints_WithAdministratorRole_ReturnOk(string url)
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Administrator });
        var response = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(response);
        Assert.True(body.Success);
    }

    [Fact]
    public async Task TopicsAndDeadlines_WithoutTokenOrWrongRole_ReturnUnauthorizedAndForbidden()
    {
        var confId = Guid.NewGuid();
        using var anonClient = _factory.CreateClient();
        using var authorClient = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author });

        var topicAnon = await anonClient.PostAsJsonAsync($"/api/conferences/{confId}/topics", new { name = "AI" });
        Assert.Equal(HttpStatusCode.Unauthorized, topicAnon.StatusCode);

        var topicAuthor = await authorClient.PostAsJsonAsync($"/api/conferences/{confId}/topics", new { name = "AI" });
        Assert.Equal(HttpStatusCode.Forbidden, topicAuthor.StatusCode);

        var deadlineAnon = await anonClient.PostAsJsonAsync($"/api/conferences/{confId}/deadlines", new { title = "Sub" });
        Assert.Equal(HttpStatusCode.Unauthorized, deadlineAnon.StatusCode);

        var deadlineAuthor = await authorClient.PostAsJsonAsync($"/api/conferences/{confId}/deadlines", new { title = "Sub" });
        Assert.Equal(HttpStatusCode.Forbidden, deadlineAuthor.StatusCode);
    }

    [Theory]
    [InlineData(RoleNames.Organizer, "/api/users")]
    [InlineData(RoleNames.Reviewer, "/api/users")]
    [InlineData(RoleNames.Reviewer, "/api/users/dashboard-summary")]
    [InlineData(RoleNames.Reviewer, "/api/conferences/dashboard-summary")]
    [InlineData(RoleNames.Reviewer, "/api/reviewer-requests")]
    public async Task HigherPrivilegeEndpoints_WithLowerRole_ReturnForbidden(string role, string url)
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { role });
        var response = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}

