using ConferenceAI.Constants.Authorization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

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

    private static async Task<Guid> CreateConferenceAsync(HttpClient organizerClient)
    {
        var resp = await organizerClient.PostAsJsonAsync("/api/conferences", new
        {
            title = $"AuditConf_{Guid.NewGuid():N}",
            acronym = $"A{Random.Shared.Next(100, 999)}",
            description = "Conference for audit log auth tests",
            startDate = DateTime.UtcNow.AddDays(30),
            endDate = DateTime.UtcNow.AddDays(32),
            location = "Hanoi"
        });

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(resp);
        Assert.True(body.Success);
        return body.Data.GetProperty("id").GetGuid();
    }

    [Fact]
    public async Task AuditLogs_GlobalWithOrganizerRole_ReturnsForbidden()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer });
        var globalResp = await client.GetAsync("/api/audit-logs");
        Assert.Equal(HttpStatusCode.Forbidden, globalResp.StatusCode);
    }

    [Fact]
    public async Task AuditLogs_OwnConferenceWithOrganizerRole_ReturnsOk()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer }, "Org Owner", $"org_own_{Guid.NewGuid():N}@huce.edu.vn");
        var confId = await CreateConferenceAsync(client);

        var confResp = await client.GetAsync($"/api/audit-logs/conferences/{confId}");
        Assert.Equal(HttpStatusCode.OK, confResp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(confResp);
        Assert.True(body.Success);
    }

    [Fact]
    public async Task AuditLogs_NonExistentConferenceWithOrganizerRole_ReturnsNotFound()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer });
        var confResp = await client.GetAsync($"/api/audit-logs/conferences/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, confResp.StatusCode);
    }

    [Fact]
    public async Task AuditLogs_OtherOrganizerConference_ReturnsForbidden()
    {
        using var ownerClient = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer }, "Org A", $"org_a_{Guid.NewGuid():N}@huce.edu.vn");
        using var otherClient = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer }, "Org B", $"org_b_{Guid.NewGuid():N}@huce.edu.vn");
        var confId = await CreateConferenceAsync(ownerClient);

        var confResp = await otherClient.GetAsync($"/api/audit-logs/conferences/{confId}");
        Assert.Equal(HttpStatusCode.Forbidden, confResp.StatusCode);
    }

    [Theory]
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

