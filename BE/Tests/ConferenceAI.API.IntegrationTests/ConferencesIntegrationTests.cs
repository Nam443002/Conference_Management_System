using ConferenceAI.Constants.Authorization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

public class ConferencesIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public ConferencesIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<Guid> CreateDraftConferenceAsync(HttpClient organizerClient)
    {
        var resp = await organizerClient.PostAsJsonAsync("/api/conferences", new
        {
            title = $"Conf_{Guid.NewGuid():N}",
            acronym = $"C{Random.Shared.Next(100, 999)}",
            description = "Integration test conference",
            startDate = DateTime.UtcNow.AddDays(30),
            endDate = DateTime.UtcNow.AddDays(32),
            location = "Hanoi"
        });

        Assert.True(
            resp.StatusCode == HttpStatusCode.Created || resp.StatusCode == HttpStatusCode.OK,
            $"Expected 201 or 200 when creating conference, got {resp.StatusCode}");

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(resp);
        Assert.True(body.Success);
        return body.Data.GetProperty("id").GetGuid();
    }

    [PostgresOnlyFact]
    [Trait("Category", "PostgresOnly")]
    public async Task ConferenceLifecycle_ValidTransitions_Succeed()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer });
        var confId = await CreateDraftConferenceAsync(client);

        var publish = await client.PostAsync($"/api/conferences/{confId}/publish", null);
        Assert.Equal(HttpStatusCode.OK, publish.StatusCode);

        var closeSub = await client.PostAsync($"/api/conferences/{confId}/close-submission", null);
        Assert.Equal(HttpStatusCode.OK, closeSub.StatusCode);

        var startReview = await client.PostAsync($"/api/conferences/{confId}/start-review", null);
        Assert.Equal(HttpStatusCode.OK, startReview.StatusCode);

        var complete = await client.PostAsync($"/api/conferences/{confId}/complete", null);
        Assert.Equal(HttpStatusCode.OK, complete.StatusCode);

        var archive = await client.PostAsync($"/api/conferences/{confId}/archive", null);
        Assert.Equal(HttpStatusCode.OK, archive.StatusCode);
    }

    [PostgresOnlyFact]
    [Trait("Category", "PostgresOnly")]
    public async Task ConferenceLifecycle_InvalidTransition_DraftToArchive_ReturnsBadRequest()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer });
        var confId = await CreateDraftConferenceAsync(client);

        var archive = await client.PostAsync($"/api/conferences/{confId}/archive", null);
        Assert.Equal(HttpStatusCode.BadRequest, archive.StatusCode);

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(archive);
        Assert.False(body.Success);
    }

    [PostgresOnlyFact]
    [Trait("Category", "PostgresOnly")]
    public async Task ReviewCriteria_Update_ReturnsOk()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer });
        var confId = await CreateDraftConferenceAsync(client);

        var resp = await client.PutAsJsonAsync($"/api/conferences/{confId}/review-criteria", new
        {
            reviewCriteria = "Originality, Technical Quality, Clarity"
        });

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.True(body.Success);
    }

    [PostgresOnlyFact]
    [Trait("Category", "PostgresOnly")]
    public async Task Deadlines_CreateAndGet_ReturnsOk()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer });
        var confId = await CreateDraftConferenceAsync(client);

        var createResp = await client.PostAsJsonAsync($"/api/conferences/{confId}/deadlines", new
        {
            name = "Paper Submission",
            dueDate = DateTime.UtcNow.AddDays(15),
            description = "Full paper deadline"
        });

        Assert.True(
            createResp.StatusCode == HttpStatusCode.Created || createResp.StatusCode == HttpStatusCode.OK,
            $"Expected 201 or 200, got {createResp.StatusCode}");

        var listResp = await client.GetAsync($"/api/conferences/{confId}/deadlines");
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(listResp);
        Assert.True(body.Success);
        Assert.True(body.Data.GetArrayLength() >= 1);
    }

    [PostgresOnlyFact]
    [Trait("Category", "PostgresOnly")]
    public async Task DashboardSummary_WithOrganizer_ReturnsOk()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Organizer });
        var resp = await client.GetAsync("/api/conferences/dashboard-summary");

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.True(body.Success);
    }
}

