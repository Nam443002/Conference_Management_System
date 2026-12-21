using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.Papers.DTOs;
using ConferenceAI.Core.Application.Reviews.DTOs;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

public class DocumentAccessIntegrationTests
{
    private sealed class FakeOllamaFactory : CustomWebApplicationFactory
    {
        protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDocumentAIAnalyzer>();
                services.AddSingleton<IDocumentAIAnalyzer, FakeDocumentAIAnalyzer>();
            });
        }
    }

    [Fact]
    public async Task DocumentReadAndAiMatrix_PaperAndOldVersion_EnforcesExactAccessRules()
    {
        using var factory = new FakeOllamaFactory();
        using var admin = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Administrator });
        using var orgOwner = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var orgOther = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var authorOwner = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var authorOther = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var assignedReviewer = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });
        using var declinedReviewer = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });
        using var unassignedReviewer = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(orgOwner.Client);
        var v1Doc = await PaperReviewTestHelpers.UploadValidPdfAsync(authorOwner.Client, "v1.pdf");
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(authorOwner.Client, confId, v1Doc.DocumentId, v1Doc.FileSize, fileName: "v1.pdf");

        // Upload v2 so v1 becomes historical PaperVersions.DocumentId while v2 becomes Paper.DocumentId
        var v2Doc = await PaperReviewTestHelpers.UploadValidPdfAsync(authorOwner.Client, "v2.pdf");
        var addV2Resp = await authorOwner.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/versions", new AddPaperVersionDto
        {
            DocumentId = v2Doc.DocumentId,
            FileName = "v2.pdf",
            FileSize = v2Doc.FileSize
        });
        Assert.Equal(HttpStatusCode.OK, addV2Resp.StatusCode);

        await PaperReviewTestHelpers.AssignReviewerAsync(orgOwner.Client, paper.Id, assignedReviewer.UserId);
        var declinedAssignment = await PaperReviewTestHelpers.AssignReviewerAsync(orgOwner.Client, paper.Id, declinedReviewer.UserId);
        Assert.Equal(HttpStatusCode.OK, (await declinedReviewer.Client.PostAsJsonAsync(
            $"/api/reviews/assignments/{declinedAssignment.Id}/decline",
            new DeclineAssignmentDto { Reason = "Cannot review" })).StatusCode);

        // Allowed roles: Owner, Admin, Conference Organizer, Assigned (non-declined) Reviewer
        var allowedClients = new[] { authorOwner.Client, admin.Client, orgOwner.Client, assignedReviewer.Client };
        foreach (var docId in new[] { v1Doc.RawDocumentId, v2Doc.RawDocumentId })
        {
            foreach (var client in allowedClients)
            {
                Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/documents/{docId}")).StatusCode);
                Assert.Equal(HttpStatusCode.Accepted, (await client.PostAsJsonAsync("/api/ai/jobs", new { documentId = docId })).StatusCode);
            }
        }

        // Denied roles: Other Organizer, Declined Reviewer, Unassigned Reviewer, Other Author
        var deniedClients = new[] { orgOther.Client, declinedReviewer.Client, unassignedReviewer.Client, authorOther.Client };
        foreach (var docId in new[] { v1Doc.RawDocumentId, v2Doc.RawDocumentId })
        {
            foreach (var client in deniedClients)
            {
                Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/documents/{docId}")).StatusCode);
                Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/api/ai/jobs", new { documentId = docId })).StatusCode);
            }
        }
    }

    [Fact]
    public async Task DeleteDocument_OnlyOwnerAndAdminAllowed_OthersForbidden()
    {
        using var factory = new FakeOllamaFactory();
        using var admin = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Administrator });
        using var orgOwner = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var authorOwner = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var authorOther = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var assignedReviewer = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(orgOwner.Client);
        var doc1 = await PaperReviewTestHelpers.UploadValidPdfAsync(authorOwner.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(authorOwner.Client, confId, doc1.DocumentId, doc1.FileSize);
        await PaperReviewTestHelpers.AssignReviewerAsync(orgOwner.Client, paper.Id, assignedReviewer.UserId);

        // Organizer, Reviewer, Other Author cannot delete doc1
        Assert.Equal(HttpStatusCode.Forbidden, (await orgOwner.Client.DeleteAsync($"/api/documents/{doc1.RawDocumentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await assignedReviewer.Client.DeleteAsync($"/api/documents/{doc1.RawDocumentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await authorOther.Client.DeleteAsync($"/api/documents/{doc1.RawDocumentId}")).StatusCode);

        // Control: owner can still read doc1, then delete it (204)
        Assert.Equal(HttpStatusCode.OK, (await authorOwner.Client.GetAsync($"/api/documents/{doc1.RawDocumentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await authorOwner.Client.DeleteAsync($"/api/documents/{doc1.RawDocumentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await authorOwner.Client.GetAsync($"/api/documents/{doc1.RawDocumentId}")).StatusCode);

        // Admin can delete owner's second document (204)
        var doc2 = await PaperReviewTestHelpers.UploadValidPdfAsync(authorOwner.Client);
        Assert.Equal(HttpStatusCode.OK, (await authorOwner.Client.GetAsync($"/api/documents/{doc2.RawDocumentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.Client.DeleteAsync($"/api/documents/{doc2.RawDocumentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await authorOwner.Client.GetAsync($"/api/documents/{doc2.RawDocumentId}")).StatusCode);
    }

    [Fact]
    public async Task GetAiJob_OnlyCreatorGetsOk_OthersIncludingAdminGetNotFound()
    {
        using var factory = new FakeOllamaFactory();
        using var admin = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Administrator });
        using var orgOwner = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var authorOwner = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var authorOther = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var assignedReviewer = await factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(orgOwner.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(authorOwner.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(authorOwner.Client, confId, doc.DocumentId, doc.FileSize);
        await PaperReviewTestHelpers.AssignReviewerAsync(orgOwner.Client, paper.Id, assignedReviewer.UserId);

        var createResp = await authorOwner.Client.PostAsJsonAsync("/api/ai/jobs", new { documentId = doc.RawDocumentId });
        Assert.Equal(HttpStatusCode.Accepted, createResp.StatusCode);
        var createBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(createResp);
        var jobId = createBody.Data.GetProperty("id").GetGuid();

        // Creator gets 200
        Assert.Equal(HttpStatusCode.OK, (await authorOwner.Client.GetAsync($"/api/ai/jobs/{jobId}")).StatusCode);

        // Everyone else including Admin, Conference Organizer, Assigned Reviewer gets 404
        Assert.Equal(HttpStatusCode.NotFound, (await admin.Client.GetAsync($"/api/ai/jobs/{jobId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await orgOwner.Client.GetAsync($"/api/ai/jobs/{jobId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await assignedReviewer.Client.GetAsync($"/api/ai/jobs/{jobId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await authorOther.Client.GetAsync($"/api/ai/jobs/{jobId}")).StatusCode);

        // Control: creator still gets 200
        Assert.Equal(HttpStatusCode.OK, (await authorOwner.Client.GetAsync($"/api/ai/jobs/{jobId}")).StatusCode);
    }
}
