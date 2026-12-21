using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Papers;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Papers.DTOs;
using ConferenceAI.Core.Application.Reviews.DTOs;
using System.Net;
using System.Net.Http.Json;

namespace ConferenceAI.API.IntegrationTests;

public class ReviewsIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public ReviewsIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    // ------------------------------------------------------------------
    // 1. Assignment authorization, self-review, status transition
    // ------------------------------------------------------------------

    [Fact]
    public async Task AssignReviewer_ByAdmin_ReturnsOk()
    {
        using var admin = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Administrator });
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);

        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(admin.Client, paper.Id, reviewer.UserId);
        Assert.Equal(ReviewAssignmentStatus.Assigned, assignment.Status);
        Assert.Equal(reviewer.UserId, assignment.ReviewerId);
    }

    [Fact]
    public async Task AssignReviewer_FirstAssignmentByOrganizer_MovesPaperFromSubmittedToUnderReview()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        Assert.Equal(PaperStatus.Submitted, paper.Status);

        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer.UserId);
        Assert.Equal(ReviewAssignmentStatus.Assigned, assignment.Status);

        var afterResp = await organizer.Client.GetAsync($"/api/papers/{paper.Id}");
        Assert.Equal(HttpStatusCode.OK, afterResp.StatusCode);
        var afterBody = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(afterResp);
        Assert.Equal(PaperStatus.UnderReview, afterBody.Data!.Status);
    }

    [Fact]
    public async Task AssignReviewer_ByOtherOrganizerAuthorOrReviewer_ReturnsForbidden()
    {
        using var orgOwner = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var orgOther = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(orgOwner.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);

        var payload = new AssignReviewerDto
        {
            PaperId = paper.Id,
            ReviewerId = reviewer.UserId,
            DueDate = DateTime.UtcNow.AddDays(14)
        };

        Assert.Equal(HttpStatusCode.Forbidden, (await orgOther.Client.PostAsJsonAsync("/api/reviews/assignments", payload)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await author.Client.PostAsJsonAsync("/api/reviews/assignments", payload)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await reviewer.Client.PostAsJsonAsync("/api/reviews/assignments", payload)).StatusCode);
    }

    [Fact]
    public async Task AssignReviewer_SubmitterSelfReview_ReturnsBadRequest()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var authorReviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author, RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(authorReviewer.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(authorReviewer.Client, confId, doc.DocumentId, doc.FileSize);

        var resp = await organizer.Client.PostAsJsonAsync("/api/reviews/assignments", new AssignReviewerDto
        {
            PaperId = paper.Id,
            ReviewerId = authorReviewer.UserId,
            DueDate = DateTime.UtcNow.AddDays(14)
        });

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.False(body.Success);
    }

    // ------------------------------------------------------------------
    // 2. Documented actual assignment behaviors (BUG_REPORT.md)
    // ------------------------------------------------------------------

    [Fact]
    public async Task AssignReviewer_CoAuthorAndSameOrganization_CurrentlyAllowed()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(
            new[] { RoleNames.Author },
            organization: PaperReviewTestHelpers.PrimaryAuthorOrganization);
        using var coAuthorReviewer = await _factory.CreatePersistedUserClientAsync(
            new[] { RoleNames.Reviewer },
            fullName: PaperReviewTestHelpers.CoAuthorName,
            email: PaperReviewTestHelpers.CoAuthorEmail,
            organization: PaperReviewTestHelpers.PrimaryAuthorOrganization);

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);

        // Actual behavior (BUG_REPORT.md - Medium): COI check only compares SubmittedByUserId, not co-author email or org.
        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, coAuthorReviewer.UserId);
        Assert.Equal(ReviewAssignmentStatus.Assigned, assignment.Status);
    }

    [Fact]
    public async Task AssignReviewer_OnWithdrawnRejectedAndAcceptedPapers_CurrentlyAllowed()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);

        // Withdrawn
        var withdrawnPaper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        Assert.Equal(HttpStatusCode.OK, (await author.Client.PostAsync($"/api/papers/{withdrawnPaper.Id}/withdraw", null)).StatusCode);
        Assert.Equal(ReviewAssignmentStatus.Assigned, (await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, withdrawnPaper.Id, reviewer.UserId)).Status);

        // Rejected
        var rejectedPaper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        Assert.Equal(HttpStatusCode.OK, (await organizer.Client.PostAsJsonAsync($"/api/papers/{rejectedPaper.Id}/decision", new MakeDecisionDto { DecisionType = DecisionType.Reject })).StatusCode);
        Assert.Equal(ReviewAssignmentStatus.Assigned, (await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, rejectedPaper.Id, reviewer.UserId)).Status);

        // Accepted
        var acceptedPaper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        Assert.Equal(HttpStatusCode.OK, (await organizer.Client.PostAsJsonAsync($"/api/papers/{acceptedPaper.Id}/decision", new MakeDecisionDto { DecisionType = DecisionType.Accept })).StatusCode);
        Assert.Equal(ReviewAssignmentStatus.Assigned, (await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, acceptedPaper.Id, reviewer.UserId)).Status);
    }

    [Fact]
    public async Task AssignReviewer_NoMaxAssignmentsLimitPerReviewer_CurrentlyAllowsManyPapers()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);

        // Actual behavior (BUG_REPORT.md - Low): no upper limit enforced on reviewer workload.
        for (var i = 0; i < 6; i++)
        {
            var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize, title: $"Workload Paper {i}");
            var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer.UserId);
            Assert.Equal(ReviewAssignmentStatus.Assigned, assignment.Status);
        }
    }

    [Fact]
    public async Task AssignReviewerAndSubmit_WhenDueDateAlreadyPassed_CurrentlyAllowed()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);

        // Actual behavior (BUG_REPORT.md - Low): past DueDate is not rejected on assign or submit.
        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(
            organizer.Client,
            paper.Id,
            reviewer.UserId,
            dueDateUtc: DateTime.UtcNow.AddDays(-5));
        Assert.Equal(ReviewAssignmentStatus.Assigned, assignment.Status);

        var submitResp = await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/submit", new SubmitReviewDto
        {
            Score = 7.5,
            EvaluationSummary = "Submitted after past due date",
            Recommendation = DecisionType.MinorRevision
        });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
    }

    // ------------------------------------------------------------------
    // 3. Accept / Decline / Submit rules
    // ------------------------------------------------------------------

    [Fact]
    public async Task AssignmentActions_WrongReviewer_ReturnsForbidden()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var assignedReviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });
        using var otherReviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, assignedReviewer.UserId);

        Assert.Equal(HttpStatusCode.Forbidden, (await otherReviewer.Client.PostAsync($"/api/reviews/assignments/{assignment.Id}/accept", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await otherReviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/decline", new DeclineAssignmentDto { Reason = "nope" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await otherReviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/submit", new SubmitReviewDto
        {
            Score = 5,
            EvaluationSummary = "Unauthorized submit",
            Recommendation = DecisionType.Reject
        })).StatusCode);

        // Assigned reviewer can still accept
        Assert.Equal(HttpStatusCode.OK, (await assignedReviewer.Client.PostAsync($"/api/reviews/assignments/{assignment.Id}/accept", null)).StatusCode);
    }

    [Fact]
    public async Task AcceptAssignment_OnlyAllowedFromAssignedStatus()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper1 = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var a1 = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper1.Id, reviewer.UserId);

        // Assigned -> Accepted OK; second Accept -> 400
        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsync($"/api/reviews/assignments/{a1.Id}/accept", null)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await reviewer.Client.PostAsync($"/api/reviews/assignments/{a1.Id}/accept", null)).StatusCode);

        // Completed -> Accept 400
        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{a1.Id}/submit", new SubmitReviewDto
        {
            Score = 8,
            EvaluationSummary = "Done",
            Recommendation = DecisionType.Accept
        })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await reviewer.Client.PostAsync($"/api/reviews/assignments/{a1.Id}/accept", null)).StatusCode);

        // Declined -> Accept 400
        var paper2 = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var a2 = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper2.Id, reviewer.UserId);
        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{a2.Id}/decline", new DeclineAssignmentDto { Reason = "Busy" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await reviewer.Client.PostAsync($"/api/reviews/assignments/{a2.Id}/accept", null)).StatusCode);
    }

    [Fact]
    public async Task DeclineAssignment_AllowedFromAssignedAndAccepted_BlocksDeclinedAndCompleted()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);

        // From Assigned
        var p1 = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var a1 = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, p1.Id, reviewer.UserId);
        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{a1.Id}/decline", new DeclineAssignmentDto { Reason = "COI" })).StatusCode);
        // Declined -> Declined blocked
        Assert.Equal(HttpStatusCode.BadRequest, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{a1.Id}/decline", new DeclineAssignmentDto { Reason = "Again" })).StatusCode);

        // From Accepted
        var p2 = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var a2 = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, p2.Id, reviewer.UserId);
        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsync($"/api/reviews/assignments/{a2.Id}/accept", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{a2.Id}/decline", new DeclineAssignmentDto { Reason = "Withdrawing" })).StatusCode);

        // Completed -> Declined blocked
        var p3 = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var a3 = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, p3.Id, reviewer.UserId);
        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{a3.Id}/submit", new SubmitReviewDto
        {
            Score = 7,
            EvaluationSummary = "Completed review",
            Recommendation = DecisionType.Accept
        })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{a3.Id}/decline", new DeclineAssignmentDto { Reason = "Too late" })).StatusCode);
    }

    [Fact]
    public async Task SubmitReview_WhenDeclined_ReturnsBadRequest()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer.UserId);

        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/decline", new DeclineAssignmentDto { Reason = "Unavailable" })).StatusCode);

        var submitResp = await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/submit", new SubmitReviewDto
        {
            Score = 6,
            EvaluationSummary = "Should fail",
            Recommendation = DecisionType.Reject
        });
        Assert.Equal(HttpStatusCode.BadRequest, submitResp.StatusCode);
    }

    [Fact]
    public async Task SubmitReview_WhenAssigned_AutoAcceptsAndMarksCompleted_AndResubmitUpdatesReview()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer.UserId);

        var firstResp = await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/submit", new SubmitReviewDto
        {
            Score = 6.5,
            EvaluationSummary = "Initial review summary",
            Recommendation = DecisionType.MinorRevision
        });
        Assert.Equal(HttpStatusCode.OK, firstResp.StatusCode);
        var firstBody = await IntegrationTestHelpers.ReadApiResponseAsync<ReviewAssignmentDto>(firstResp);
        Assert.Equal(ReviewAssignmentStatus.Completed, firstBody.Data!.Status);
        Assert.NotNull(firstBody.Data.ResponseDate);
        var reviewId = firstBody.Data.Review!.Id;

        // Resubmit after Completed currently updates the existing Review in place.
        var secondResp = await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/submit", new SubmitReviewDto
        {
            Score = 9.0,
            EvaluationSummary = "Updated review summary",
            Recommendation = DecisionType.Accept
        });
        Assert.Equal(HttpStatusCode.OK, secondResp.StatusCode);
        var secondBody = await IntegrationTestHelpers.ReadApiResponseAsync<ReviewAssignmentDto>(secondResp);
        Assert.Equal(ReviewAssignmentStatus.Completed, secondBody.Data!.Status);
        Assert.Equal(reviewId, secondBody.Data.Review!.Id);
        Assert.Equal(9.0, secondBody.Data.Review.Score);
        Assert.Equal("Updated review summary", secondBody.Data.Review.EvaluationSummary);
    }

    [Theory]
    [InlineData(0, HttpStatusCode.OK)]
    [InlineData(10, HttpStatusCode.OK)]
    [InlineData(-0.1, HttpStatusCode.BadRequest)]
    [InlineData(10.1, HttpStatusCode.BadRequest)]
    public async Task SubmitReview_ScoreBounds_ValidateZeroToTen(double score, HttpStatusCode expectedStatus)
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer.UserId);

        var resp = await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/submit", new SubmitReviewDto
        {
            Score = score,
            EvaluationSummary = "Boundary score test",
            Recommendation = DecisionType.Accept
        });

        Assert.Equal(expectedStatus, resp.StatusCode);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task SubmitReview_MissingEvaluationSummary_ReturnsBadRequest(string summary)
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer.UserId);

        var resp = await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/submit", new SubmitReviewDto
        {
            Score = 7,
            EvaluationSummary = summary,
            Recommendation = DecisionType.MinorRevision
        });

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    // ------------------------------------------------------------------
    // 4. Double-blind anonymization (raw JSON assertions)
    // ------------------------------------------------------------------

    [Fact]
    public async Task DoubleBlind_ReviewerGetPaperByIdAndList_RawJsonHidesAuthorDecisionAndConfidentialFields()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author }, PaperReviewTestHelpers.PrimaryAuthorName, PaperReviewTestHelpers.PrimaryAuthorEmail, PaperReviewTestHelpers.PrimaryAuthorOrganization);
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client, "blinded.pdf");
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(
            author.Client,
            confId,
            doc.DocumentId,
            doc.FileSize,
            fileName: "blinded.pdf",
            submissionNotes: "Blinded submission");

        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer.UserId);
        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/submit", new SubmitReviewDto
        {
            Score = 8,
            EvaluationSummary = "Solid work",
            Recommendation = DecisionType.Accept,
            ConfidentialCommentsToChair = "SECRET_CHAIR_ONLY_COMMENT"
        })).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await organizer.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", new MakeDecisionDto
        {
            DecisionType = DecisionType.Accept,
            CommentsToAuthor = "SECRET_DECISION_TO_AUTHOR",
            InternalNotes = "SECRET_INTERNAL_DECISION_NOTE"
        })).StatusCode);

        string[] forbiddenTokens =
        [
            PaperReviewTestHelpers.PrimaryAuthorName,
            PaperReviewTestHelpers.PrimaryAuthorEmail,
            PaperReviewTestHelpers.PrimaryAuthorOrganization,
            PaperReviewTestHelpers.CoAuthorName,
            PaperReviewTestHelpers.CoAuthorEmail,
            PaperReviewTestHelpers.CoAuthorOrganization,
            author.UserId.ToString(),
            "SECRET_DECISION_TO_AUTHOR",
            "SECRET_INTERNAL_DECISION_NOTE",
            "SECRET_CHAIR_ONLY_COMMENT"
        ];

        var byIdResp = await reviewer.Client.GetAsync($"/api/papers/{paper.Id}");
        Assert.Equal(HttpStatusCode.OK, byIdResp.StatusCode);
        var byIdRaw = await byIdResp.Content.ReadAsStringAsync();

        var listResp = await reviewer.Client.GetAsync($"/api/papers?conferenceId={confId}");
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
        var listRaw = await listResp.Content.ReadAsStringAsync();

        foreach (var token in forbiddenTokens)
        {
            Assert.DoesNotContain(token, byIdRaw, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain(token, listRaw, StringComparison.OrdinalIgnoreCase);
        }

        var byIdBody = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(
            new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(byIdRaw, System.Text.Encoding.UTF8, "application/json") });
        Assert.Empty(byIdBody.Data!.Authors);
        Assert.Empty(byIdBody.Data.Decisions);
        Assert.Equal(Guid.Empty, byIdBody.Data.SubmittedByUserId);
    }

    [Fact]
    public async Task DoubleBlind_FileNameAndSubmissionNotesWithAuthorIdentity_CurrentlyLeakedToReviewer()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var leakedFileName = "Nguyen_Tac_Gia_A_Truong_Doan_A.pdf";
        var leakedNotes = "Submitted by Nguyen Tac Gia A at Truong Doan A";

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client, leakedFileName);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(
            author.Client,
            confId,
            doc.DocumentId,
            doc.FileSize,
            fileName: leakedFileName,
            submissionNotes: leakedNotes);
        await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer.UserId);

        var resp = await reviewer.Client.GetAsync($"/api/papers/{paper.Id}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var rawJson = await resp.Content.ReadAsStringAsync();

        // Actual behavior (BUG_REPORT.md - High): MUST invert these assertions once BE masks FileName/SubmissionNotes for reviewers.
        Assert.Contains(leakedFileName, rawJson, StringComparison.Ordinal);
        Assert.Contains(leakedNotes, rawJson, StringComparison.Ordinal);
    }

    [Fact]
    public async Task DoubleBlind_ReviewerSeesOnlyOwnAssignmentWithMaskedLabel_AndUnassignedReviewerBlocked()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer1 = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer }, "Real Rev One", "rev1-real@test.local");
        using var reviewer2 = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer }, "Real Rev Two", "rev2-real@test.local");
        using var unassignedReviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);

        var a1 = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer1.UserId);
        var a2 = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer2.UserId);

        Assert.Equal(HttpStatusCode.OK, (await reviewer2.Client.PostAsJsonAsync($"/api/reviews/assignments/{a2.Id}/submit", new SubmitReviewDto
        {
            Score = 4,
            EvaluationSummary = "REV2_PRIVATE_EVALUATION",
            Recommendation = DecisionType.Reject
        })).StatusCode);

        var r1Resp = await reviewer1.Client.GetAsync($"/api/papers/{paper.Id}");
        Assert.Equal(HttpStatusCode.OK, r1Resp.StatusCode);
        var r1Raw = await r1Resp.Content.ReadAsStringAsync();
        Assert.DoesNotContain("REV2_PRIVATE_EVALUATION", r1Raw, StringComparison.Ordinal);
        Assert.DoesNotContain("Real Rev Two", r1Raw, StringComparison.Ordinal);
        Assert.DoesNotContain("rev2-real@test.local", r1Raw, StringComparison.Ordinal);

        var r1Body = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(
            new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(r1Raw, System.Text.Encoding.UTF8, "application/json") });
        Assert.Single(r1Body.Data!.Reviews);
        Assert.Equal(a1.Id, r1Body.Data.Reviews[0].AssignmentId);
        Assert.Equal("Phản biện viên #1", r1Body.Data.Reviews[0].ReviewerDisplayName);

        // Unassigned reviewer cannot see paper by id or in list
        Assert.Equal(HttpStatusCode.Forbidden, (await unassignedReviewer.Client.GetAsync($"/api/papers/{paper.Id}")).StatusCode);
        var unassignedList = await IntegrationTestHelpers.ReadApiResponseAsync<List<PaperDto>>(
            await unassignedReviewer.Client.GetAsync($"/api/papers?conferenceId={confId}"));
        Assert.DoesNotContain(unassignedList.Data!, p => p.Id == paper.Id);
    }

    [Fact]
    public async Task DoubleBlind_AuthorGetPaper_RawJsonHidesReviewerIdentityConfidentialAndInternalNotes()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer }, "Secret Reviewer Name", "secret-rev@test.local");

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);
        var assignment = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer.UserId);

        Assert.Equal(HttpStatusCode.OK, (await reviewer.Client.PostAsJsonAsync($"/api/reviews/assignments/{assignment.Id}/submit", new SubmitReviewDto
        {
            Score = 8.5,
            EvaluationSummary = "Visible summary to author",
            Recommendation = DecisionType.Accept,
            ConfidentialCommentsToChair = "CHAIR_CONFIDENTIAL_SECRET"
        })).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await organizer.Client.PostAsJsonAsync($"/api/papers/{paper.Id}/decision", new MakeDecisionDto
        {
            DecisionType = DecisionType.Accept,
            CommentsToAuthor = "Congratulations",
            InternalNotes = "INTERNAL_CHAIR_NOTES_SECRET"
        })).StatusCode);

        var resp = await author.Client.GetAsync($"/api/papers/{paper.Id}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var rawJson = await resp.Content.ReadAsStringAsync();

        Assert.DoesNotContain("Secret Reviewer Name", rawJson, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("secret-rev@test.local", rawJson, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(reviewer.UserId.ToString(), rawJson, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("CHAIR_CONFIDENTIAL_SECRET", rawJson, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("INTERNAL_CHAIR_NOTES_SECRET", rawJson, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("Visible summary to author", rawJson, StringComparison.Ordinal);

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<PaperDto>(
            new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(rawJson, System.Text.Encoding.UTF8, "application/json") });
        Assert.Equal("Phản biện viên #1", body.Data!.Reviews[0].ReviewerDisplayName);
    }

    [Fact]
    public async Task GetAssignments_AuthorReceivesEmpty_ReviewerReceivesOnlyOwn()
    {
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var author = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer1 = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });
        using var reviewer2 = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });

        var confId = await PaperReviewTestHelpers.CreateOpenConferenceAsync(organizer.Client);
        var doc = await PaperReviewTestHelpers.UploadValidPdfAsync(author.Client);
        var paper = await PaperReviewTestHelpers.SubmitPaperAsync(author.Client, confId, doc.DocumentId, doc.FileSize);

        var a1 = await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer1.UserId);
        await PaperReviewTestHelpers.AssignReviewerAsync(organizer.Client, paper.Id, reviewer2.UserId);

        var authorResp = await author.Client.GetAsync($"/api/reviews/assignments?paperId={paper.Id}");
        Assert.Equal(HttpStatusCode.OK, authorResp.StatusCode);
        var authorBody = await IntegrationTestHelpers.ReadApiResponseAsync<List<ReviewAssignmentDto>>(authorResp);
        Assert.Empty(authorBody.Data!);

        var r1Resp = await reviewer1.Client.GetAsync($"/api/reviews/assignments?paperId={paper.Id}");
        Assert.Equal(HttpStatusCode.OK, r1Resp.StatusCode);
        var r1Body = await IntegrationTestHelpers.ReadApiResponseAsync<List<ReviewAssignmentDto>>(r1Resp);
        Assert.Single(r1Body.Data!);
        Assert.Equal(a1.Id, r1Body.Data![0].Id);
        Assert.Equal(reviewer1.UserId, r1Body.Data[0].ReviewerId);
    }
}
