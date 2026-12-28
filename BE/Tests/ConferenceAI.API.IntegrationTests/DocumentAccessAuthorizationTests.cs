using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.InfrastructureBase.FileStorage;
using ConferenceAI.WebAPIBase.Responses;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;

namespace ConferenceAI.API.IntegrationTests;

public sealed class DocumentAccessAuthorizationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public DocumentAccessAuthorizationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory.WithInMemoryDb(true);
    }

    [Fact]
    public async Task AuthorDocument_EnforcesRoleBasedAccessAndDeleteRules()
    {
        var authorAClient = _factory.CreateAuthenticatedClient(
            [RoleNames.Author],
            "Author A",
            "author-a@huce.edu.vn");
        var authorBClient = _factory.CreateAuthenticatedClient(
            [RoleNames.Author],
            "Author B",
            "author-b@huce.edu.vn");
        var unassignedReviewerClient = _factory.CreateAuthenticatedClient(
            [RoleNames.Reviewer],
            "Reviewer",
            "reviewer@huce.edu.vn");
        var adminClient = _factory.CreateAuthenticatedClient(
            [RoleNames.Administrator],
            "Admin",
            "admin@huce.edu.vn");

        // 1. Author A uploads PDF
        var uploadContent = new MultipartFormDataContent();
        var pdfBytes = Encoding.ASCII.GetBytes("%PDF-1.7\n%test\n");
        var fileContent = new ByteArrayContent(pdfBytes);
        fileContent.Headers.ContentType = MediaTypeHeaderValue.Parse("application/pdf");
        uploadContent.Add(fileContent, "file", "paper-rbac.pdf");

        var uploadResponse = await authorAClient.PostAsync("/api/documents", uploadContent);
        Assert.Equal(HttpStatusCode.Created, uploadResponse.StatusCode);
        var uploadEnvelope = await uploadResponse.Content.ReadFromJsonAsync<ApiResponse<StoredFileDto>>();
        Assert.NotNull(uploadEnvelope?.Data);
        var documentId = uploadEnvelope.Data.Id;
        var authorAId = uploadEnvelope.Data.OwnerId;

        // 2. Author B cannot read, delete, or queue AI on Author A's document
        Assert.Equal(HttpStatusCode.Forbidden, (await authorBClient.GetAsync($"/api/documents/{documentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await authorBClient.DeleteAsync($"/api/documents/{documentId}")).StatusCode);
        Assert.Equal(
            HttpStatusCode.Forbidden,
            (await authorBClient.PostAsJsonAsync("/api/ai/jobs", new { documentId })).StatusCode);

        // 3. Unassigned Reviewer cannot read or delete Author A's document
        var reviewerList = await unassignedReviewerClient.GetFromJsonAsync<ApiResponse<List<StoredFileDto>>>("/api/documents");
        Assert.DoesNotContain(reviewerList!.Data!, d => d.Id == documentId);
        Assert.Equal(HttpStatusCode.Forbidden, (await unassignedReviewerClient.GetAsync($"/api/documents/{documentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await unassignedReviewerClient.DeleteAsync($"/api/documents/{documentId}")).StatusCode);

        // 4. Administrator can list, download, queue AI job, and share unified job result with Author A
        var adminList = await adminClient.GetFromJsonAsync<ApiResponse<List<StoredFileDto>>>("/api/documents");
        Assert.Contains(adminList!.Data!, d => d.Id == documentId);
        Assert.Equal(HttpStatusCode.OK, (await adminClient.GetAsync($"/api/documents/{documentId}")).StatusCode);

        var aiEnqueueResponse = await adminClient.PostAsJsonAsync("/api/ai/jobs", new { documentId });
        Assert.Equal(HttpStatusCode.Accepted, aiEnqueueResponse.StatusCode);
        var jobEnvelope = await aiEnqueueResponse.Content.ReadFromJsonAsync<ApiResponse<AIProcessingJobDto>>();
        Assert.NotNull(jobEnvelope?.Data);
        Assert.Equal(authorAId, jobEnvelope.Data.OwnerId);

        var latestByAuthor = await authorAClient.GetAsync($"/api/ai/jobs/document/{documentId}");
        Assert.Equal(HttpStatusCode.OK, latestByAuthor.StatusCode);

        var latestByAdmin = await adminClient.GetAsync($"/api/ai/jobs/document/{documentId}");
        Assert.Equal(HttpStatusCode.OK, latestByAdmin.StatusCode);

        // Chờ job AI kết thúc để không bị chặn 409 khi test admin xóa file.
        for (var attempt = 0; attempt < 50; attempt++)
        {
            var poll = await adminClient.GetFromJsonAsync<ApiResponse<AIProcessingJobDto>>(
                $"/api/ai/jobs/{jobEnvelope.Data.Id}");
            if (poll?.Data?.Status is AIProcessingJobStatus.Completed or AIProcessingJobStatus.Failed)
            {
                break;
            }

            await Task.Delay(20);
        }

        // 5. Administrator can delete Author A's document
        Assert.Equal(HttpStatusCode.NoContent, (await adminClient.DeleteAsync($"/api/documents/{documentId}")).StatusCode);
    }
}
