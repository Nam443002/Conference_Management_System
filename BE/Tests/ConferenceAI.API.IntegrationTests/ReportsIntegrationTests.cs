using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Papers.DTOs;
using ConferenceAI.Core.Application.Reports.DTOs;
using ConferenceAI.Core.Application.Reviews.DTOs;
using System.Net;
using System.Net.Http.Json;

namespace ConferenceAI.API.IntegrationTests;

public class ReportsIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public ReportsIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task GetSummary_WithoutToken_ReturnsUnauthorized()
    {
        using var client = _factory.CreateClient();
        var resp = await client.GetAsync("/api/reports/summary");
        Assert.Equal(HttpStatusCode.Unauthorized, resp.StatusCode);
    }

    [Theory]
    [InlineData(RoleNames.Author)]
    [InlineData(RoleNames.Reviewer)]
    public async Task GetSummary_WithAuthorOrReviewerRole_ReturnsForbidden(string role)
    {
        using var user = await _factory.CreatePersistedUserClientAsync(new[] { role });
        var resp = await user.Client.GetAsync("/api/reports/summary");
        Assert.Equal(HttpStatusCode.Forbidden, resp.StatusCode);
    }

    [Fact]
    public async Task GetSummary_WithAdminAndOrganizer_ReturnsOkAndMatchesSeededData()
    {
        using var admin = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Administrator });
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer }, "Top Reviewer One");

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);

        var p1 = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize, title: "Report Paper 1");
        await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize, title: "Report Paper 2");

        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, p1.Id, reviewer.UserId);
        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/submit", new SubmitReviewDto
        {
            Score = 8.0,
            EvaluationSummary = "Strong paper",
            Recommendation = DecisionType.Accept
        })).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await organizer.Client.PostAsJsonAsync($"/api/papers/{p1.Id}/decision", new MakeDecisionDto
        {
            DecisionType = DecisionType.Accept
        })).StatusCode);

        var orgResp = await organizer.Client.GetAsync($"/api/reports/summary?conferenceId={confId}");
        Assert.Equal(HttpStatusCode.OK, orgResp.StatusCode);
        var orgBody = await IntegrationTestHelpers.ReadApiResponseAsync<ReportSummaryDto>(orgResp);
        Assert.True(orgBody.Success);

        var summary = orgBody.Data!;
        Assert.Equal(1, summary.TotalConferences);
        Assert.Equal(2, summary.TotalSubmissions);
        Assert.Equal(2, summary.AcceptanceStats.Total);
        Assert.Equal(1, summary.AcceptanceStats.Accepted);
        Assert.Equal(0, summary.AcceptanceStats.Rejected);
        Assert.Equal(1, summary.AcceptanceStats.Pending);
        Assert.Single(summary.TopReviewers);
        Assert.Equal(1, summary.TopReviewers[0].ReviewedCount);
        Assert.Equal(8.0, summary.TopReviewers[0].AverageScore);

        var adminResp = await admin.Client.GetAsync($"/api/reports/summary?conferenceId={confId}");
        Assert.Equal(HttpStatusCode.OK, adminResp.StatusCode);
        var adminBody = await IntegrationTestHelpers.ReadApiResponseAsync<ReportSummaryDto>(adminResp);
        Assert.True(adminBody.Success);
        Assert.Equal(2, adminBody.Data!.TotalSubmissions);
        Assert.Equal(1, adminBody.Data.AcceptanceStats.Accepted);
    }

    [Fact]
    public async Task GetSummary_OrganizerQueryingOtherConference_ReturnsOkWithEmptyStatsAndGlobalReviewerCount()
    {
        using var orgOwner = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var orgOther = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var _ = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(orgOwner.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);

        // Actual behavior (BUG_REPORT.md - Medium): returns 200 with empty stats instead of 403, and TotalReviewers is global.
        var resp = await orgOther.Client.GetAsync($"/api/reports/summary?conferenceId={confId}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<ReportSummaryDto>(resp);
        Assert.True(body.Success);
        Assert.Equal(0, body.Data!.TotalConferences);
        Assert.Equal(0, body.Data.TotalSubmissions);
        Assert.Empty(body.Data.TopReviewers);
        Assert.True(body.Data.TotalReviewers >= 1);
    }
}
