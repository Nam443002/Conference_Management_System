using ConferenceAI.Constants.Authorization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

public class AuditLogsIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public AuditLogsIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task LockAndUnlockUser_GeneratesExpectedAuditLogs()
    {
        using var admin = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Administrator });
        using var target = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        Assert.Equal(HttpStatusCode.OK, (await admin.Client.PostAsync($"/api/users/{target.UserId}/lock", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.Client.PostAsync($"/api/users/{target.UserId}/unlock", null)).StatusCode);

        var logsResp = await admin.Client.GetAsync("/api/audit-logs?entityName=User&action=StatusChange");
        Assert.Equal(HttpStatusCode.OK, logsResp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(logsResp);
        Assert.True(body.Success);

        var userLogs = body.Data.EnumerateArray()
            .Where(l => l.GetProperty("entityId").GetString() == target.UserId.ToString())
            .Select(l => l.GetProperty("details").GetString() ?? string.Empty)
            .ToList();

        Assert.Contains(userLogs, d => d.Contains("Khóa tài khoản") && d.Contains(target.Email));
        Assert.Contains(userLogs, d => d.Contains("Mở khóa tài khoản") && d.Contains(target.Email));
    }

    [Fact]
    public async Task ApproveReviewerRequest_GeneratesExpectedAuditLog()
    {
        using var admin = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Administrator });
        using var candidate = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var createResp = await candidate.Client.PostAsJsonAsync("/api/reviewer-requests", new
        {
            institution = "HUCE",
            expertise = "AI & Software Testing"
        });
        Assert.Equal(HttpStatusCode.OK, createResp.StatusCode);
        var createBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(createResp);
        var requestId = createBody.Data.GetProperty("id").GetGuid();

        var approveResp = await admin.Client.PostAsync($"/api/reviewer-requests/{requestId}/approve", null);
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);

        var logsResp = await admin.Client.GetAsync("/api/audit-logs?entityName=ReviewerRequest&action=Approve");
        Assert.Equal(HttpStatusCode.OK, logsResp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(logsResp);
        Assert.True(body.Success);

        var details = body.Data.EnumerateArray()
            .Where(l => l.GetProperty("entityId").GetString() == requestId.ToString())
            .Select(l => l.GetProperty("details").GetString() ?? string.Empty)
            .ToList();

        Assert.Single(details);
        Assert.Contains(requestId.ToString(), details[0]);
        Assert.Contains(candidate.UserId.ToString(), details[0]);
    }

    [Fact]
    public async Task AuditLogs_OrganizerSeesOnlyOwnConferenceLogs()
    {
        using var orgA = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var orgB = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confA = await PaperReviewTestHelpers.CreateOpenConferenceAsync(orgA.Client);
        var confB = await PaperReviewTestHelpers.CreateOpenConferenceAsync(orgB.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);

        var paperA = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confA, doc.DocumentId, doc.FileSize, title: "ConfA Unique Paper");
        var paperB = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confB, doc.DocumentId, doc.FileSize, title: "ConfB Unique Paper");

        var respA = await orgA.Client.GetAsync($"/api/audit-logs/conferences/{confA}");
        Assert.Equal(HttpStatusCode.OK, respA.StatusCode);
        var rawA = await respA.Content.ReadAsStringAsync();
        Assert.Contains(paperA.Code, rawA);
        Assert.DoesNotContain(paperB.Code, rawA);

        Assert.Equal(HttpStatusCode.Forbidden, (await orgA.Client.GetAsync($"/api/audit-logs/conferences/{confB}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await orgA.Client.GetAsync("/api/audit-logs")).StatusCode);
    }
}
