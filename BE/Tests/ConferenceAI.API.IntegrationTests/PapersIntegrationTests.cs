using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Conferences;
using ConferenceAI.Constants.Papers;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Papers.DTOs;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

public class PapersIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public PapersIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    // ------------------------------------------------------------------
    // 1. Submit validation
    // ------------------------------------------------------------------

    [Fact]
    public async Task SubmitPaper_ValidPayload_ReturnsOkWithCreatedPaper()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var uploaded = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, uploaded.DocumentId, uploaded.FileSize);

        Assert.Equal(confId, paper.ConferenceId);
        Assert.Equal(uploaded.DocumentId, paper.DocumentId);
        Assert.Equal(PaperStatus.Submitted, paper.Status);
        Assert.Single(paper.Versions);
        Assert.Equal(2, paper.Authors.Count);
    }

    [Theory]
    [InlineData("", "Valid abstract")]
    [InlineData("   ", "Valid abstract")]
    [InlineData("Valid title", "")]
    [InlineData("Valid title", "   ")]
    public async Task SubmitPaper_MissingTitleOrAbstract_ReturnsBadRequest(string title, string @abstract)
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);

        var resp = await author.Client.PostAsJsonAsync("/api/papers", new CreatePaperDto
        {
            ConferenceId = confId,
            Title = title,
            Abstract = @abstract
        });

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.False(body.Success);
    }

    [Fact]
    public async Task SubmitPaper_EmptyAuthorsList_DefaultsToSubmitterAsCorrespondingAuthor()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author }, "Default Submitter");
        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);

        var resp = await author.Client.PostAsJsonAsync("/api/papers", new CreatePaperDto
        {
            ConferenceId = confId,
            Title = "Paper Without Explicit Authors",
            Abstract = "Abstract content",
            Authors = Array.Empty<CreatePaperAuthorDto>()
        });

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(resp);
        Assert.True(body.Success);
        Assert.Single(body.Data!.Authors);
        Assert.Equal(author.Email, body.Data.Authors[0].Email);
        Assert.True(body.Data.Authors[0].IsCorresponding);
    }

    [Theory]
    [InlineData("", "author@test.local")]
    [InlineData("Valid Name", "")]
    public async Task SubmitPaper_AuthorMissingNameOrEmail_ReturnsBadRequest(string fullName, string email)
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);

        var resp = await author.Client.PostAsJsonAsync("/api/papers", new CreatePaperDto
        {
            ConferenceId = confId,
            Title = "Paper With Invalid Author",
            Abstract = "Abstract content",
            Authors = [new CreatePaperAuthorDto { FullName = fullName, Email = email }]
        });

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.False(body.Success);
    }

    [Fact]
    public async Task SubmitPaper_EmptyDocumentId_ReturnsOkWithoutCreatingVersion()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);

        var resp = await author.Client.PostAsJsonAsync("/api/papers", new CreatePaperDto
        {
            ConferenceId = confId,
            Title = "Paper With Empty DocumentId",
            Abstract = "Abstract content",
            DocumentId = Guid.Empty
        });

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(resp);
        Assert.True(body.Success);
        Assert.Empty(body.Data!.Versions);
    }

    [Fact]
    public async Task AddVersion_EmptyDocumentId_ReturnsBadRequest()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var uploaded = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, uploaded.DocumentId, uploaded.FileSize);

        var resp = await author.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/versions", new AddPaperVersionDto
        {
            DocumentId = Guid.Empty,
            FileName = "empty.pdf",
            FileSize = 100
        });

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.False(body.Success);
    }

    // ------------------------------------------------------------------
    // 2. Conference status & deadline checks
    // ------------------------------------------------------------------

    [Fact]
    public async Task SubmitPaper_ConferenceInDraftStatus_ReturnsBadRequest()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var suffix = Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();
        var confResp = await organizer.Client.PostAsJsonAsync("/api/conferences", new
        {
            title = $"DraftConf {suffix}",
            acronym = $"DR{suffix}",
            description = "Draft conference",
            startDate = DateTime.UtcNow.AddDays(40),
            endDate = DateTime.UtcNow.AddDays(42),
            location = "Hanoi"
        });
        Assert.Equal(HttpStatusCode.OK, confResp.StatusCode);
        var confBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(confResp);
        var confId = confBody.Data.GetProperty("id").GetGuid();

        var resp = await author.Client.PostAsJsonAsync("/api/papers", new CreatePaperDto
        {
            ConferenceId = confId,
            Title = "Draft Conference Paper",
            Abstract = "Abstract content"
        });

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.False(body.Success);
        Assert.NotNull(body.Errors);
        Assert.Contains("CONFERENCE_NOT_OPEN", body.Errors!);
    }

    [Fact]
    public async Task SubmitPaper_ConferenceSubmissionClosed_ReturnsBadRequest()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var closeResp = await organizer.Client.PostAsync($"/api/conferences/{confId}/close-submission", null);
        Assert.Equal(HttpStatusCode.OK, closeResp.StatusCode);

        var resp = await author.Client.PostAsJsonAsync("/api/papers", new CreatePaperDto
        {
            ConferenceId = confId,
            Title = "Closed Conference Paper",
            Abstract = "Abstract content"
        });

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.False(body.Success);
        Assert.NotNull(body.Errors);
        Assert.Contains("CONFERENCE_NOT_OPEN", body.Errors!);
    }

    [Fact]
    public async Task SubmitPaper_SubmissionDeadlinePassed_ReturnsBadRequest()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(
            organizer.Client,
            submissionDueDateUtc: DateTime.UtcNow.AddDays(-1));

        var resp = await author.Client.PostAsJsonAsync("/api/papers", new CreatePaperDto
        {
            ConferenceId = confId,
            Title = "Late Paper",
            Abstract = "Abstract content"
        });

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.False(body.Success);
        Assert.NotNull(body.Errors);
        Assert.Contains("SUBMISSION_DEADLINE_PASSED", body.Errors!);
    }

    // ------------------------------------------------------------------
    // 3. Paper versions
    // ------------------------------------------------------------------

    [Fact]
    public async Task AddVersion_ValidNewDocument_IncrementsVersionKeepsHistoryAndUpdatesPaperDocumentId()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var v1File = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client, "v1.pdf");
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, v1File.DocumentId, v1File.FileSize, fileName: "v1.pdf");

        var v2File = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client, "v2.pdf");
        var resp = await author.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/versions", new AddPaperVersionDto
        {
            DocumentId = v2File.DocumentId,
            FileName = "v2.pdf",
            FileSize = v2File.FileSize,
            SubmissionNotes = "Revised manuscript"
        });

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(resp);
        Assert.True(body.Success);
        Assert.Equal(v2File.DocumentId, body.Data!.DocumentId);
        Assert.Equal(2, body.Data.Versions.Count);
        Assert.Equal(2, body.Data.Versions[0].VersionNumber);
        Assert.Equal(v2File.DocumentId, body.Data.Versions[0].DocumentId);
        Assert.Equal(1, body.Data.Versions[1].VersionNumber);
        Assert.Equal(v1File.DocumentId, body.Data.Versions[1].DocumentId);
    }

    [Fact]
    public async Task AddVersion_WhenPaperRejectedOrWithdrawn_ReturnsBadRequest()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);

        // Rejected case
        var rejFile = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var rejectedPaper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, rejFile.DocumentId, rejFile.FileSize);
        var rejectResp = await organizer.Client.PostAsJsonAsync($"/api/papers/{rejectedPaper.Id}/decision", new MakeDecisionDto
        {
            DecisionType = DecisionType.Reject,
            CommentsToAuthor = "Not accepted"
        });
        Assert.Equal(HttpStatusCode.OK, rejectResp.StatusCode);

        var newFile = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var addOnRejected = await author.Client.PostAsJsonAsync($"/api/papers/{rejectedPaper.Id}/versions", new AddPaperVersionDto
        {
            DocumentId = newFile.DocumentId,
            FileName = "v2.pdf",
            FileSize = newFile.FileSize
        });
        Assert.Equal(HttpStatusCode.BadRequest, addOnRejected.StatusCode);

        // Withdrawn case
        var wdFile = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var withdrawnPaper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, wdFile.DocumentId, wdFile.FileSize);
        var withdrawResp = await author.Client.PostAsync($"/api/papers/{withdrawnPaper.Id}/withdraw", null);
        Assert.Equal(HttpStatusCode.OK, withdrawResp.StatusCode);

        var addOnWithdrawn = await author.Client.PostAsJsonAsync($"/api/papers/{withdrawnPaper.Id}/versions", new AddPaperVersionDto
        {
            DocumentId = newFile.DocumentId,
            FileName = "v2.pdf",
            FileSize = newFile.FileSize
        });
        Assert.Equal(HttpStatusCode.BadRequest, addOnWithdrawn.StatusCode);
    }

    // ------------------------------------------------------------------
    // 4. Withdraw
    // ------------------------------------------------------------------

    [Fact]
    public async Task WithdrawPaper_FromSubmitted_SetsStatusWithdrawn()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var file = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, file.DocumentId, file.FileSize);

        var resp = await author.Client.PostAsync($"/api/papers/{paper.Id}/withdraw", null);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(resp);
        Assert.True(body.Success);
        Assert.Equal(PaperStatus.Withdrawn, body.Data!.Status);
    }

    [Theory]
    [InlineData(DecisionType.Accept)]
    [InlineData(DecisionType.Reject)]
    public async Task WithdrawPaper_WhenAcceptedOrRejected_ReturnsBadRequest(DecisionType decision)
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var file = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, file.DocumentId, file.FileSize);

        var decResp = await organizer.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", new MakeDecisionDto
        {
            DecisionType = decision
        });
        Assert.Equal(HttpStatusCode.OK, decResp.StatusCode);

        var withdrawResp = await author.Client.PostAsync($"/api/papers/{paper.Id}/withdraw", null);
        Assert.Equal(HttpStatusCode.BadRequest, withdrawResp.StatusCode);
    }

    [Fact]
    public async Task WithdrawPaper_WhenAlreadyWithdrawn_ReturnsBadRequest()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var file = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, file.DocumentId, file.FileSize);

        var first = await author.Client.PostAsync($"/api/papers/{paper.Id}/withdraw", null);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        var second = await author.Client.PostAsync($"/api/papers/{paper.Id}/withdraw", null);
        Assert.Equal(HttpStatusCode.BadRequest, second.StatusCode);
    }

    // ------------------------------------------------------------------
    // 5. Update status lock & Admin bypass
    // ------------------------------------------------------------------

    [Fact]
    public async Task UpdatePaper_SubmittedAndRevisionRequired_ReturnsOkForAuthor()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var file = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, file.DocumentId, file.FileSize);

        var updateSubmitted = await author.Client.PutAsJsonAsync($"/api/papers/{paper.Id}", new UpdatePaperDto
        {
            Title = "Updated Title v1",
            Abstract = "Updated Abstract v1"
        });
        Assert.Equal(HttpStatusCode.OK, updateSubmitted.StatusCode);

        var revisionResp = await organizer.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", new MakeDecisionDto
        {
            DecisionType = DecisionType.MinorRevision
        });
        Assert.Equal(HttpStatusCode.OK, revisionResp.StatusCode);

        var updateRevision = await author.Client.PutAsJsonAsync($"/api/papers/{paper.Id}", new UpdatePaperDto
        {
            Title = "Updated Title v2",
            Abstract = "Updated Abstract v2"
        });
        Assert.Equal(HttpStatusCode.OK, updateRevision.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(updateRevision);
        Assert.Equal("Updated Title v2", body.Data!.Title);
    }

    [Fact]
    public async Task UpdatePaper_WhenUnderReview_AuthorBlockedWithPaperLockedButAdminBypasses()
    {
        using var admin = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Administrator });
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var file = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, file.DocumentId, file.FileSize);
        await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer.UserId);

        var authorUpdate = await author.Client.PutAsJsonAsync($"/api/papers/{paper.Id}", new UpdatePaperDto
        {
            Title = "Blocked Author Update",
            Abstract = "Should be locked"
        });
        Assert.Equal(HttpStatusCode.BadRequest, authorUpdate.StatusCode);
        var errBody = await IntegrationTestHelpers.ReadApiResponseAsync<object>(authorUpdate);
        Assert.NotNull(errBody.Errors);
        Assert.Contains("PAPER_LOCKED", errBody.Errors!);

        var adminUpdate = await admin.Client.PutAsJsonAsync($"/api/papers/{paper.Id}", new UpdatePaperDto
        {
            Title = "Admin Override Update",
            Abstract = "Allowed for Admin"
        });
        Assert.Equal(HttpStatusCode.OK, adminUpdate.StatusCode);
        var adminBody = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(adminUpdate);
        Assert.Equal("Admin Override Update", adminBody.Data!.Title);
    }

    // ------------------------------------------------------------------
    // 6. IDOR & cross-organizer isolation
    // ------------------------------------------------------------------

    [Fact]
    public async Task PaperIdor_AuthorBCannotAccessOrMutateAuthorAPaper_WhileAuthorAKeepsControl()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var authorA = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var authorB = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var fileA = await PaperReviewTestHelpers.UploadValidPdfAsync(authorA.Client);
        var paperA = await PaperReviewTestHelpers.SubmitPaperAsync(authorA.Client, confId, fileA.DocumentId, fileA.FileSize);
        var fileB = await PaperReviewTestHelpers.UploadValidPdfAsync(authorB.Client);

        // Control before B attacks
        var ownerGetBefore = await authorA.Client.GetAsync($"/api/papers/{paperA.Id}");
        Assert.Equal(HttpStatusCode.OK, ownerGetBefore.StatusCode);

        // Author B blocked on every operation
        Assert.Equal(HttpStatusCode.Forbidden, (await authorB.Client.GetAsync($"/api/papers/{paperA.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await authorB.Client.PutAsJsonAsync($"/api/papers/{paperA.Id}", new UpdatePaperDto
        {
            Title = "Hacked",
            Abstract = "Hacked"
        })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await authorB.Client.PostAsJsonAsync($"/api/papers/{paperA.Id}/versions", new AddPaperVersionDto
        {
            DocumentId = fileB.DocumentId,
            FileName = "evil.pdf",
            FileSize = fileB.FileSize
        })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await authorB.Client.PostAsync($"/api/papers/{paperA.Id}/withdraw", null)).StatusCode);

        // Control after B attacks: A can still read, update, add version, withdraw
        var ownerGetAfter = await authorA.Client.GetAsync($"/api/papers/{paperA.Id}");
        Assert.Equal(HttpStatusCode.OK, ownerGetAfter.StatusCode);

        var ownerUpdate = await authorA.Client.PutAsJsonAsync($"/api/papers/{paperA.Id}", new UpdatePaperDto
        {
            Title = "Still Editable By Owner",
            Abstract = "Owner still controls paper"
        });
        Assert.Equal(HttpStatusCode.OK, ownerUpdate.StatusCode);

        var ownerAddVersion = await authorA.Client.PostAsJsonAsync($"/api/papers/{paperA.Id}/versions", new AddPaperVersionDto
        {
            DocumentId = fileA.DocumentId,
            FileName = "v2.pdf",
            FileSize = fileA.FileSize
        });
        Assert.Equal(HttpStatusCode.OK, ownerAddVersion.StatusCode);

        var ownerWithdraw = await authorA.Client.PostAsync($"/api/papers/{paperA.Id}/withdraw", null);
        Assert.Equal(HttpStatusCode.OK, ownerWithdraw.StatusCode);
    }

    [Fact]
    public async Task GetPapers_OrganizerSeesOnlyOwnConferencePapers()
    {
        using var orgOwner = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var orgOther = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizerClient: orgOwner.Client);
        var file = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, file.DocumentId, file.FileSize);

        // Owner organizer sees paper by id and in list
        Assert.Equal(HttpStatusCode.OK, (await orgOwner.Client.GetAsync($"/api/papers/{paper.Id}")).StatusCode);
        var ownerList = await IntegrationTestHelpers.ReadApiResponseAsync<List<PaperDto>>(
            await orgOwner.Client.GetAsync($"/api/papers?conferenceId={confId}"));
        Assert.Contains(ownerList.Data!, p => p.Id == paper.Id);

        // Other organizer is forbidden by id and gets empty list for that conference
        Assert.Equal(HttpStatusCode.Forbidden, (await orgOther.Client.GetAsync($"/api/papers/{paper.Id}")).StatusCode);
        var otherList = await IntegrationTestHelpers.ReadApiResponseAsync<List<PaperDto>>(
            await orgOther.Client.GetAsync($"/api/papers?conferenceId={confId}"));
        Assert.DoesNotContain(otherList.Data!, p => p.Id == paper.Id);
    }

    // ------------------------------------------------------------------
    // 7. Decision authorization
    // ------------------------------------------------------------------

    [Fact]
    public async Task MakeDecision_AuthorizationMatrix_EnforcesManagerRoleAndConferenceOwnership()
    {
        using var admin = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Administrator });
        using var orgOwner = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var orgOther = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(orgOwner.Client);
        var file = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, file.DocumentId, file.FileSize);
        await PaperReviewTestHelpers.AssignReviewerAsync(orgOwner.Client, paper.Id, reviewer.UserId);

        var payload = new MakeDecisionDto { DecisionType = DecisionType.MinorRevision, CommentsToAuthor = "revise" };

        Assert.Equal(HttpStatusCode.Forbidden, (await orgOther.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", payload)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await author.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", payload)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await reviewer.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", payload)).StatusCode);

        var orgResp = await orgOwner.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", payload);
        Assert.Equal(HttpStatusCode.OK, orgResp.StatusCode);

        var adminResp = await admin.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", new MakeDecisionDto
        {
            DecisionType = DecisionType.Accept,
            CommentsToAuthor = "admin accepted"
        });
        Assert.Equal(HttpStatusCode.OK, adminResp.StatusCode);
    }

    // ------------------------------------------------------------------
    // 8. Documented actual behaviors requiring BE confirmation (BUG_REPORT.md)
    // ------------------------------------------------------------------

    [Fact]
    public async Task SubmitPaper_AttachingAnotherUsersDocumentId_CurrentlyAcceptedAndExposesDocument()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var victimAuthor = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var attackerAuthor = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var victimDoc = await PaperReviewTestHelpers.UploadValidPdfAsync(victimAuthor.Client, "victim-secret.pdf");

        // Actual behavior (logged in BUG_REPORT.md - Medium): PaperService does not check DocumentId ownership.
        var submitResp = await attackerAuthor.Client.PostAsJsonAsync("/api/papers", new CreatePaperDto
        {
            ConferenceId = confId,
            Title = "Paper Referencing Victim Document",
            Abstract = "Testing missing DocumentId ownership check",
            DocumentId = victimDoc.DocumentId,
            FileName = "stolen.pdf",
            FileSize = victimDoc.FileSize
        });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);

        // Side effect: conference organizer can now download victim's unrelated PDF.
        var organizerReadVictimDoc = await organizer.Client.GetAsync($"/api/documents/{victimDoc.RawDocumentId}");
        Assert.Equal(HttpStatusCode.OK, organizerReadVictimDoc.StatusCode);
    }

    [Fact]
    public async Task SubmitPaper_NonExistentDocumentId_CurrentlyAccepted()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var fakeDocId = Guid.NewGuid();

        // Actual behavior (logged in BUG_REPORT.md - Medium): no check that DocumentId exists in storage.
        var submitResp = await author.Client.PostAsJsonAsync("/api/papers", new CreatePaperDto
        {
            ConferenceId = confId,
            Title = "Paper With Fake DocumentId",
            Abstract = "Document does not exist in storage",
            DocumentId = fakeDocId,
            FileName = "ghost.pdf",
            FileSize = 123
        });

        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(submitResp);
        Assert.Equal(fakeDocId, body.Data!.DocumentId);
    }

    [Fact]
    public async Task MakeDecision_OverwritingAcceptedWithRejected_CurrentlyAllowedAndAppendsDecision()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var file = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, file.DocumentId, file.FileSize);

        var acceptResp = await organizer.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", new MakeDecisionDto
        {
            DecisionType = DecisionType.Accept
        });
        Assert.Equal(HttpStatusCode.OK, acceptResp.StatusCode);

        // Actual behavior (logged in BUG_REPORT.md - Medium): MakeDecision only blocks Withdrawn.
        var rejectResp = await organizer.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", new MakeDecisionDto
        {
            DecisionType = DecisionType.Reject
        });
        Assert.Equal(HttpStatusCode.OK, rejectResp.StatusCode);

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(rejectResp);
        Assert.Equal(PaperStatus.Rejected, body.Data!.Status);
        Assert.Equal(2, body.Data.Decisions.Count);
    }

    [PostgresOnlyFact]
    public async Task SubmitPaper_TitleExceeds500Chars_ReturnsInternalServerErrorOnPostgres()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);

        // Actual behavior (logged in BUG_REPORT.md - Low): DTO/service has no max-length validation; Postgres rejects with 500.
        var resp = await author.Client.PostAsJsonAsync("/api/papers", new CreatePaperDto
        {
            ConferenceId = confId,
            Title = new string('A', 501),
            Abstract = "Abstract content"
        });

        Assert.Equal(HttpStatusCode.InternalServerError, resp.StatusCode);
    }
}
