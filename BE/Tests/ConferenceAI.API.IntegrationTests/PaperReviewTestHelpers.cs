using ConferenceAI.Constants.Conferences;
using ConferenceAI.Core.Application.Papers.DTOs;
using ConferenceAI.Core.Application.Reviews.DTOs;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

internal static class PaperReviewTestHelpers
{
    public const string PrimaryAuthorName = "Nguyen Tac Gia A";
    public const string PrimaryAuthorEmail = "author-a@test.local";
    public const string PrimaryAuthorOrganization = "Truong Doan A";

    public const string CoAuthorName = "Tran Dong Tac Gia B";
    public const string CoAuthorEmail = "coauthor-b@test.local";
    public const string CoAuthorOrganization = "Vien Nghien Cuu B";

    public sealed record UploadedPdfResult(Guid DocumentId, string RawDocumentId, long FileSize, string FileName);

    public static async Task<Guid> CreateOpenConferenceAsync(
        HttpClient organizerClient,
        string? title = null,
        string? acronym = null,
        DateTime? submissionDueDateUtc = null)
    {
        var suffix = Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();
        var createResp = await organizerClient.PostAsJsonAsync("/api/conferences", new
        {
            title = title ?? $"Conference {suffix}",
            acronym = acronym ?? $"CF{suffix}",
            description = "Integration test conference open for submission",
            startDate = DateTime.UtcNow.AddDays(45),
            endDate = DateTime.UtcNow.AddDays(47),
            location = "Hanoi"
        });

        Assert.Equal(HttpStatusCode.OK, createResp.StatusCode);
        var createBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(createResp);
        Assert.True(createBody.Success);
        var conferenceId = createBody.Data.GetProperty("id").GetGuid();

        var deadlineResp = await organizerClient.PostAsJsonAsync($"/api/conferences/{conferenceId}/deadlines", new
        {
            type = DeadlineType.FullPaperSubmission,
            name = "Full Paper Submission",
            dueDate = submissionDueDateUtc ?? DateTime.UtcNow.AddDays(30),
            description = "Future submission deadline for integration tests"
        });

        Assert.Equal(HttpStatusCode.OK, deadlineResp.StatusCode);
        var deadlineBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(deadlineResp);
        Assert.True(deadlineBody.Success);

        var publishResp = await organizerClient.PostAsync($"/api/conferences/{conferenceId}/publish", null);
        Assert.Equal(HttpStatusCode.OK, publishResp.StatusCode);
        var publishBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(publishResp);
        Assert.True(publishBody.Success);

        return conferenceId;
    }

    public static async Task<UploadedPdfResult> UploadValidPdfAsync(
        HttpClient client,
        string fileName = "manuscript.pdf")
    {
        var pdfBytes = IntegrationTestHelpers.CreateMinimalValidPdfBytes();
        using var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(pdfBytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(fileContent, "file", fileName);

        var uploadResp = await client.PostAsync("/api/documents", form);
        Assert.Equal(HttpStatusCode.Created, uploadResp.StatusCode);

        var uploadBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(uploadResp);
        Assert.True(uploadBody.Success);

        var rawId = uploadBody.Data.GetProperty("id").GetString();
        Assert.False(string.IsNullOrWhiteSpace(rawId));
        var documentId = Guid.Parse(rawId!);

        return new UploadedPdfResult(documentId, rawId!, pdfBytes.LongLength, fileName);
    }

    public static async Task<PaperDto> SubmitPaperAsync(
        HttpClient authorClient,
        Guid conferenceId,
        Guid documentId,
        long fileSize,
        string? title = null,
        string? @abstract = null,
        string? keywords = "ai, testing, double-blind",
        string fileName = "manuscript.pdf",
        string? submissionNotes = "Initial submission",
        IReadOnlyList<CreatePaperAuthorDto>? authors = null)
    {
        var payload = new CreatePaperDto
        {
            ConferenceId = conferenceId,
            Title = title ?? $"Research Paper {Guid.NewGuid():N}",
            Abstract = @abstract ?? "Abstract for automated integration testing of submission and double-blind review.",
            Keywords = keywords,
            DocumentId = documentId,
            FileName = fileName,
            FileSize = fileSize,
            SubmissionNotes = submissionNotes,
            Authors = authors ??
            [
                new CreatePaperAuthorDto
                {
                    FullName = PrimaryAuthorName,
                    Email = PrimaryAuthorEmail,
                    Organization = PrimaryAuthorOrganization,
                    Country = "Vietnam",
                    IsCorresponding = true
                },
                new CreatePaperAuthorDto
                {
                    FullName = CoAuthorName,
                    Email = CoAuthorEmail,
                    Organization = CoAuthorOrganization,
                    Country = "Vietnam",
                    IsCorresponding = false
                }
            ]
        };

        var submitResp = await authorClient.PostAsJsonAsync("/api/papers", payload);
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);

        var submitBody = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(submitResp);
        Assert.True(submitBody.Success);
        Assert.NotNull(submitBody.Data);
        return submitBody.Data!;
    }

    public static async Task<ReviewAssignmentDto> AssignReviewerAsync(
        HttpClient organizerClient,
        Guid paperId,
        Guid reviewerId,
        DateTime? dueDateUtc = null,
        string? invitationNote = "Please review this blinded submission.")
    {
        var payload = new AssignReviewerDto
        {
            PaperId = paperId,
            ReviewerId = reviewerId,
            DueDate = dueDateUtc ?? DateTime.UtcNow.AddDays(14),
            InvitationNote = invitationNote
        };

        var assignResp = await organizerClient.PostAsJsonAsync("/api/reviews/assignments", payload);
        Assert.Equal(HttpStatusCode.OK, assignResp.StatusCode);

        var assignBody = await IntegrationTestHelpers.ReadApiResponseAsync<ReviewAssignmentDto>(assignResp);
        Assert.True(assignBody.Success);
        Assert.NotNull(assignBody.Data);
        return assignBody.Data!;
    }
}
