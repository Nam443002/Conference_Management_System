using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Papers;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Papers.DTOs;
using Microsoft.EntityFrameworkCore;
using System.Net;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

public class TestInfrastructureSmokeTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public TestInfrastructureSmokeTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task PersistedUserHelper_CreatesAllFourRolesActiveInDatabase()
    {
        var rolesToVerify = new[]
        {
            RoleNames.Administrator,
            RoleNames.Organizer,
            RoleNames.Reviewer,
            RoleNames.Author
        };

        foreach (var role in rolesToVerify)
        {
            using var userCtx = await _factory.CreatePersistedUserClientAsync(new[] { role });

            var dbUser = await _factory.ExecuteDbContextAsync(db =>
                db.Users
                    .Include(u => u.UserRoles)
                        .ThenInclude(ur => ur.Role)
                    .FirstOrDefaultAsync(u => u.Id == userCtx.UserId));

            Assert.NotNull(dbUser);
            Assert.Equal(UserStatus.Active, dbUser!.Status);
            Assert.NotNull(dbUser.EmailVerifiedAt);
            Assert.Contains(dbUser.UserRoles, ur => ur.Role.Name == role);

            var meResp = await userCtx.Client.GetAsync("/api/auth/me");
            Assert.Equal(HttpStatusCode.OK, meResp.StatusCode);

            var meBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(meResp);
            Assert.True(meBody.Success);
            Assert.Equal(userCtx.Email, meBody.Data.GetProperty("email").GetString());
        }
    }

    [Fact]
    public async Task PaperSubmissionHelper_CreatesOpenConferenceUploadsPdfAndSubmitsPaper()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var conferenceId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var uploaded = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(
            author.Client,
            conferenceId,
            uploaded.DocumentId,
            uploaded.FileSize);

        Assert.Equal(conferenceId, paper.ConferenceId);
        Assert.Equal(uploaded.DocumentId, paper.DocumentId);
        Assert.Equal(PaperStatus.Submitted, paper.Status);
        Assert.Single(paper.Versions);
        Assert.Equal(1, paper.Versions[0].VersionNumber);
        Assert.Equal(2, paper.Authors.Count);
        Assert.Contains(paper.Authors, a =>
            a.FullName == PaperReviewTestHelpers.PrimaryAuthorName &&
            a.Email == PaperReviewTestHelpers.PrimaryAuthorEmail &&
            a.Organization == PaperReviewTestHelpers.PrimaryAuthorOrganization);
        Assert.Contains(paper.Authors, a =>
            a.FullName == PaperReviewTestHelpers.CoAuthorName &&
            a.Email == PaperReviewTestHelpers.CoAuthorEmail &&
            a.Organization == PaperReviewTestHelpers.CoAuthorOrganization);
    }

    [Fact]
    public async Task ReviewerAssignmentHelper_AssignsPersistedReviewerAndMovesPaperToUnderReview()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var conferenceId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var uploaded = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(
            author.Client,
            conferenceId,
            uploaded.DocumentId,
            uploaded.FileSize);

        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(
            organizer.Client,
            paper.Id,
            reviewer.UserId);

        Assert.Equal(paper.Id, assignment.PaperId);
        Assert.Equal(reviewer.UserId, assignment.ReviewerId);
        Assert.Equal(ReviewAssignmentStatus.Assigned, assignment.Status);

        var paperResp = await organizer.Client.GetAsync($"/api/papers/{paper.Id}");
        Assert.Equal(HttpStatusCode.OK, paperResp.StatusCode);

        var paperBody = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(paperResp);
        Assert.True(paperBody.Success);
        Assert.Equal(PaperStatus.UnderReview, paperBody.Data!.Status);
        Assert.Single(paperBody.Data.Reviews);
    }
}
