using System.Net;
using System.Net.Http.Headers;
using System.Text;
using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Conferences;
using ConferenceAI.Constants.Papers;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Audit.Services;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Application.Papers.DTOs;
using ConferenceAI.Core.Application.Papers.Services;
using ConferenceAI.Core.Application.Reviews.DTOs;
using ConferenceAI.Core.Application.Reviews.Services;
using ConferenceAI.Core.Domain.Conferences;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Core.Domain.Papers;
using ConferenceAI.Core.Domain.Reviews;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.API.IntegrationTests;

public sealed class PaperReviewWorkflowRulesTests
{
    private static WebApplicationFactory<Program> CreateInMemoryFactory()
    {
        var dbName = $"PaperWorkflowRules_{Guid.NewGuid():N}";
        return new CustomWebApplicationFactory().WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                var toRemove = services
                    .Where(d =>
                        d.ServiceType == typeof(DbContextOptions<ConferenceDbContext>) ||
                        d.ServiceType == typeof(DbContextOptions) ||
                        d.ServiceType == typeof(ConferenceDbContext) ||
                        d.ServiceType == typeof(IConferenceDbContext) ||
                        (d.ServiceType.IsGenericType &&
                         d.ServiceType.GetGenericTypeDefinition().FullName ==
                         "Microsoft.EntityFrameworkCore.Infrastructure.IDbContextOptionsConfiguration`1" &&
                         d.ServiceType.GenericTypeArguments[0] == typeof(ConferenceDbContext)))
                    .ToList();

                foreach (var descriptor in toRemove)
                {
                    services.Remove(descriptor);
                }

                services.AddDbContext<ConferenceDbContext>(options =>
                    options.UseInMemoryDatabase(dbName));

                services.AddScoped<IConferenceDbContext>(provider =>
                    provider.GetRequiredService<ConferenceDbContext>());
            });
        });
    }
    private sealed class StubCurrentUserService : ICurrentUserService
    {
        public Guid? UserId { get; set; }
        public string? Email { get; set; }
        public IReadOnlyCollection<string> Roles { get; set; } = Array.Empty<string>();
        public bool IsAuthenticated => UserId.HasValue;
        public bool IsInRole(string roleName) => Roles.Contains(roleName, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class NoOpAuditLogService : IAuditLogService
    {
        public Task LogAsync(
            string action,
            string entityName,
            string? entityId = null,
            Guid? conferenceId = null,
            string? details = null,
            CancellationToken ct = default) => Task.CompletedTask;

        public Task<IReadOnlyList<ConferenceAI.Core.Application.Audit.DTOs.AuditLogDto>> GetLogsAsync(
            string? entityName = null,
            string? action = null,
            CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<ConferenceAI.Core.Application.Audit.DTOs.AuditLogDto>>(
                Array.Empty<ConferenceAI.Core.Application.Audit.DTOs.AuditLogDto>());

        public Task<IReadOnlyList<ConferenceAI.Core.Application.Audit.DTOs.AuditLogDto>> GetLogsByConferenceAsync(
            Guid conferenceId,
            CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<ConferenceAI.Core.Application.Audit.DTOs.AuditLogDto>>(
                Array.Empty<ConferenceAI.Core.Application.Audit.DTOs.AuditLogDto>());
    }

    private static async Task<(
        User Chair,
        User OtherOrganizer,
        User Author,
        User CoAuthorReviewer,
        User SameOrgReviewer,
        User IndependentReviewer,
        Conference Conference,
        Paper Paper)> SeedCoreScenarioAsync(
        ConferenceDbContext db,
        ConferenceStatus conferenceStatus = ConferenceStatus.OpenForSubmission,
        params Deadline[] deadlines)
    {
        var roleOrganizer = new Role(RoleNames.Organizer);
        var roleAuthor = new Role(RoleNames.Author);
        var roleReviewer = new Role(RoleNames.Reviewer);
        db.Roles.AddRange(roleOrganizer, roleAuthor, roleReviewer);

        var chair = new User("Chair One", "chair@huce.edu.vn", "Hash@123", "Org Chair", "Vietnam");
        chair.VerifyEmail();

        var otherOrg = new User("Other Organizer", "other-org@huce.edu.vn", "Hash@123", "Org Other", "Vietnam");
        otherOrg.VerifyEmail();

        var author = new User("Author One", "author1@huce.edu.vn", "Hash@123", "HUST Lab", "Vietnam");
        author.VerifyEmail();

        var coAuthorReviewer = new User("CoAuthor Rev", "coauthor@huce.edu.vn", "Hash@123", "External Uni", "Vietnam");
        coAuthorReviewer.VerifyEmail();

        var sameOrgReviewer = new User("SameOrg Rev", "sameorg@huce.edu.vn", "Hash@123", "HUST Lab", "Vietnam");
        sameOrgReviewer.VerifyEmail();

        var independentReviewer = new User("Independent Rev", "indep@huce.edu.vn", "Hash@123", "MIT Lab", "USA");
        independentReviewer.VerifyEmail();

        db.Users.AddRange(chair, otherOrg, author, coAuthorReviewer, sameOrgReviewer, independentReviewer);
        db.UserRoles.AddRange(
            new UserRole(chair.Id, roleOrganizer.Id),
            new UserRole(otherOrg.Id, roleOrganizer.Id),
            new UserRole(author.Id, roleAuthor.Id),
            new UserRole(coAuthorReviewer.Id, roleReviewer.Id),
            new UserRole(sameOrgReviewer.Id, roleReviewer.Id),
            new UserRole(independentReviewer.Id, roleReviewer.Id));

        var conference = new Conference(
            "AI Conference",
            $"AI{Guid.NewGuid():N}"[..10],
            "Description",
            DateTime.UtcNow.AddDays(30),
            DateTime.UtcNow.AddDays(32),
            chair.Id);

        if (conferenceStatus >= ConferenceStatus.OpenForSubmission)
            conference.Publish(chair.Id);
        if (conferenceStatus >= ConferenceStatus.SubmissionClosed)
            conference.CloseSubmission(chair.Id);
        if (conferenceStatus >= ConferenceStatus.UnderReview)
            conference.StartReview(chair.Id);
        if (conferenceStatus >= ConferenceStatus.Completed)
            conference.Complete(chair.Id);
        if (conferenceStatus >= ConferenceStatus.Archived)
            conference.Archive(chair.Id);

        db.Conferences.Add(conference);

        foreach (var deadline in deadlines)
        {
            var bound = new Deadline(
                conference.Id,
                deadline.Type,
                deadline.Name,
                deadline.DueDate,
                deadline.Description,
                chair.Id);
            db.Deadlines.Add(bound);
        }

        var docId = Guid.NewGuid();
        var paper = new Paper(
            conference.Id,
            $"AI-2026-{Guid.NewGuid():N}"[..14],
            "Deep Learning Study",
            "Detailed abstract text",
            author.Id,
            documentId: docId);

        paper.Authors.Add(new PaperAuthor(paper.Id, author.FullName, author.Email, author.Organization, "Vietnam", true, 1));
        paper.Authors.Add(new PaperAuthor(paper.Id, "CoAuthor Rev", coAuthorReviewer.Email, "HUST Lab", "Vietnam", false, 2));
        paper.Versions.Add(new PaperVersion(paper.Id, 1, docId, "NguyenVanA_HUST_Secret.pdf", 1024, null, author.Id));

        db.Papers.Add(paper);
        await db.SaveChangesAsync();

        return (chair, otherOrg, author, coAuthorReviewer, sameOrgReviewer, independentReviewer, conference, paper);
    }

    [Fact]
    public async Task PaperDto_SetsCanManagePaperOnlyForConferenceOwnerOrAdmin()
    {
        using var factory = CreateInMemoryFactory();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var (chair, otherOrg, _, _, _, independentRev, conference, paper) = await SeedCoreScenarioAsync(db);
        var currentUser = new StubCurrentUserService();
        var paperService = new PaperService(db, currentUser, new NoOpAuditLogService());

        currentUser.UserId = chair.Id;
        currentUser.Roles = [RoleNames.Organizer];
        var chairDto = await paperService.GetPaperByIdAsync(paper.Id);
        Assert.True(chairDto.CanManagePaper);
        Assert.Equal(chair.Id, chairDto.ConferenceCreatedBy);

        var assignment = new ReviewAssignment(paper.Id, independentRev.Id, DateTime.UtcNow.AddDays(7), null, chair.Id);
        db.ReviewAssignments.Add(assignment);
        await db.SaveChangesAsync();

        // Other organizer is also an assigned reviewer, NOT chair of this conference.
        var otherAssignment = new ReviewAssignment(paper.Id, otherOrg.Id, DateTime.UtcNow.AddDays(7), null, chair.Id);
        db.ReviewAssignments.Add(otherAssignment);
        await db.SaveChangesAsync();

        currentUser.UserId = otherOrg.Id;
        currentUser.Roles = [RoleNames.Organizer, RoleNames.Reviewer];
        var nonOwnerDto = await paperService.GetPaperByIdAsync(paper.Id);
        Assert.False(nonOwnerDto.CanManagePaper);
        Assert.Equal(conference.CreatedBy, nonOwnerDto.ConferenceCreatedBy);
        Assert.Empty(nonOwnerDto.Authors);
        Assert.Equal($"{paper.Code}_v1.pdf", nonOwnerDto.Versions[0].FileName);
    }

    [Fact]
    public async Task AssignReviewer_EnforcesConferenceStatusAnd3LayerCoi()
    {
        using var factory = CreateInMemoryFactory();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var (chair, _, author, coAuthorRev, sameOrgRev, independentRev, _, paper) =
            await SeedCoreScenarioAsync(db, ConferenceStatus.Draft);

        var currentUser = new StubCurrentUserService
        {
            UserId = chair.Id,
            Roles = [RoleNames.Organizer]
        };
        var reviewService = new ReviewService(db, currentUser, new NoOpAuditLogService());

        // Draft conference cannot assign reviewers
        var draftEx = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            reviewService.AssignReviewerAsync(new AssignReviewerDto
            {
                PaperId = paper.Id,
                ReviewerId = independentRev.Id,
                DueDate = DateTime.UtcNow.AddDays(7)
            }));
        Assert.Equal("CONFERENCE_NOT_REVIEWABLE", draftEx.ErrorCode);

        // Publish conference so assignment is allowed
        var conf = await db.Conferences.FindAsync(paper.ConferenceId);
        conf!.Publish(chair.Id);
        await db.SaveChangesAsync();

        // Candidate list marks COI flags
        var candidates = await reviewService.GetReviewerCandidatesAsync(paper.Id);
        Assert.True(candidates.First(c => c.UserId == coAuthorRev.Id).HasConflictOfInterest);
        Assert.True(candidates.First(c => c.UserId == sameOrgRev.Id).HasConflictOfInterest);
        Assert.False(candidates.First(c => c.UserId == independentRev.Id).HasConflictOfInterest);

        // Layer 1: Self-review blocked even if reviewer also holds Author role
        var selfEx = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            reviewService.AssignReviewerAsync(new AssignReviewerDto
            {
                PaperId = paper.Id,
                ReviewerId = author.Id,
                DueDate = DateTime.UtcNow.AddDays(7)
            }));
        Assert.Equal("COI_SELF_REVIEW", selfEx.ErrorCode);

        // Layer 2: Co-author email blocked
        var coAuthorEx = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            reviewService.AssignReviewerAsync(new AssignReviewerDto
            {
                PaperId = paper.Id,
                ReviewerId = coAuthorRev.Id,
                DueDate = DateTime.UtcNow.AddDays(7)
            }));
        Assert.Equal("COI_CO_AUTHOR", coAuthorEx.ErrorCode);

        // Layer 3: Same organization warns/blocks unless explicitly confirmed
        var orgEx = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            reviewService.AssignReviewerAsync(new AssignReviewerDto
            {
                PaperId = paper.Id,
                ReviewerId = sameOrgRev.Id,
                DueDate = DateTime.UtcNow.AddDays(7),
                ConfirmOrganizationConflict = false
            }));
        Assert.Equal("COI_SAME_ORGANIZATION", orgEx.ErrorCode);

        var confirmedAssignment = await reviewService.AssignReviewerAsync(new AssignReviewerDto
        {
            PaperId = paper.Id,
            ReviewerId = sameOrgRev.Id,
            DueDate = DateTime.UtcNow.AddDays(7),
            ConfirmOrganizationConflict = true
        });
        Assert.Equal(sameOrgRev.Id, confirmedAssignment.ReviewerId);
    }

    [Fact]
    public async Task SubmitReview_BlocksWhenDueDateOrConferenceDeadlineOrDecisionLocked()
    {
        using var factory = CreateInMemoryFactory();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var (chair, _, _, _, _, independentRev, conference, paper) = await SeedCoreScenarioAsync(
            db,
            ConferenceStatus.UnderReview,
            new Deadline(
                Guid.NewGuid(),
                DeadlineType.ReviewDeadline,
                "Review Deadline",
                DateTime.UtcNow.AddDays(-1)));

        var assignment = new ReviewAssignment(
            paper.Id,
            independentRev.Id,
            DateTime.UtcNow.AddDays(3),
            null,
            chair.Id);
        db.ReviewAssignments.Add(assignment);
        await db.SaveChangesAsync();

        var currentUser = new StubCurrentUserService
        {
            UserId = independentRev.Id,
            Roles = [RoleNames.Reviewer]
        };
        var reviewService = new ReviewService(db, currentUser, new NoOpAuditLogService());

        var deadlineEx = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            reviewService.SubmitReviewAsync(assignment.Id, new SubmitReviewDto
            {
                Score = 8,
                EvaluationSummary = "Solid work",
                Recommendation = DecisionType.Accept
            }));
        Assert.Equal("REVIEW_DEADLINE_PASSED", deadlineEx.ErrorCode);

        // Extend conference deadline, then lock by decision
        var confDeadline = db.Deadlines.First(d => d.ConferenceId == conference.Id && d.Type == DeadlineType.ReviewDeadline);
        confDeadline.Update(confDeadline.Name, DateTime.UtcNow.AddDays(5));
        db.Decisions.Add(new Decision(paper.Id, DecisionType.Accept, chair.Id, "Accepted"));
        await db.SaveChangesAsync();

        var decisionEx = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            reviewService.SubmitReviewAsync(assignment.Id, new SubmitReviewDto
            {
                Score = 8,
                EvaluationSummary = "Solid work",
                Recommendation = DecisionType.Accept
            }));
        Assert.Equal("REVIEW_LOCKED_BY_DECISION", decisionEx.ErrorCode);
    }

    [Fact]
    public async Task AddPaperVersion_EnforcesStatusAndCameraReadyDeadline()
    {
        using var factory = CreateInMemoryFactory();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();

        var (_, _, author, _, _, _, conference, paper) = await SeedCoreScenarioAsync(
            db,
            ConferenceStatus.OpenForSubmission,
            new Deadline(
                Guid.NewGuid(),
                DeadlineType.CameraReady,
                "Camera Ready",
                DateTime.UtcNow.AddDays(-1)));

        var currentUser = new StubCurrentUserService
        {
            UserId = author.Id,
            Roles = [RoleNames.Author]
        };
        var paperService = new PaperService(db, currentUser, new NoOpAuditLogService());

        // UnderReview blocks uploading new version
        paper.ChangeStatus(PaperStatus.UnderReview, author.Id);
        await db.SaveChangesAsync();

        var underReviewEx = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            paperService.AddPaperVersionAsync(paper.Id, new AddPaperVersionDto
            {
                DocumentId = Guid.NewGuid(),
                FileName = "v2.pdf",
                FileSize = 2048
            }));
        Assert.Equal("PAPER_UNDER_REVIEW", underReviewEx.ErrorCode);

        // Accepted after CameraReady deadline blocks upload
        paper.ChangeStatus(PaperStatus.Accepted, author.Id);
        await db.SaveChangesAsync();

        var cameraReadyEx = await Assert.ThrowsAsync<UserFriendlyException>(() =>
            paperService.AddPaperVersionAsync(paper.Id, new AddPaperVersionDto
            {
                DocumentId = Guid.NewGuid(),
                FileName = "camera-ready.pdf",
                FileSize = 2048
            }));
        Assert.Equal("CAMERA_READY_DEADLINE_PASSED", cameraReadyEx.ErrorCode);

        // Extending CameraReady deadline allows Camera-Ready upload
        var crDeadline = db.Deadlines.First(d => d.ConferenceId == conference.Id && d.Type == DeadlineType.CameraReady);
        crDeadline.Update(crDeadline.Name, DateTime.UtcNow.AddDays(3));
        await db.SaveChangesAsync();

        var updatedPaper = await paperService.AddPaperVersionAsync(paper.Id, new AddPaperVersionDto
        {
            DocumentId = Guid.NewGuid(),
            FileName = "camera-ready.pdf",
            FileSize = 4096
        });
        Assert.Equal(2, updatedPaper.Versions.Count);
    }

    [Fact]
    public async Task DownloadDocument_AnonymizesFilenameForReviewer_AndKeepsOriginalForAuthor()
    {
        using var factory = CreateInMemoryFactory();

        Guid authorId = Guid.Empty;
        Guid reviewerId = Guid.Empty;
        string paperCode = string.Empty;
        string storedDocumentId = string.Empty;

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
            var fileStorage = scope.ServiceProvider.GetRequiredService<IFileStorageService>();

            var roleAuthor = new Role(RoleNames.Author);
            var roleReviewer = new Role(RoleNames.Reviewer);
            db.Roles.AddRange(roleAuthor, roleReviewer);

            var chair = new User("Chair", "chair-dl@huce.edu.vn", "Hash@123", "HUCE", "Vietnam");
            var author = new User("Author", "author-dl@huce.edu.vn", "Hash@123", "HUCE", "Vietnam");
            var reviewer = new User("Reviewer", "rev-dl@huce.edu.vn", "Hash@123", "Other", "Vietnam");
            chair.VerifyEmail();
            author.VerifyEmail();
            reviewer.VerifyEmail();

            db.Users.AddRange(chair, author, reviewer);
            db.UserRoles.AddRange(
                new UserRole(author.Id, roleAuthor.Id),
                new UserRole(reviewer.Id, roleReviewer.Id));

            var conf = new Conference("Conf", "DL2026", "Desc", DateTime.UtcNow.AddDays(10), DateTime.UtcNow.AddDays(11), chair.Id);
            conf.Publish(chair.Id);
            db.Conferences.Add(conf);

            var pdfBytes = Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF");
            await using var ms = new MemoryStream(pdfBytes);
            var stored = await fileStorage.SavePdfAsync(
                new UploadedFileDto("NguyenVanA_HUST_Secret.pdf", "application/pdf", pdfBytes.Length, ms),
                author.Id);

            storedDocumentId = stored.Id;
            var docGuid = Guid.Parse(stored.Id);

            var paper = new Paper(conf.Id, "DL2026-001", "Blind Test", "Abstract", author.Id, documentId: docGuid);
            paper.Versions.Add(new PaperVersion(paper.Id, 1, docGuid, "NguyenVanA_HUST_Secret.pdf", pdfBytes.Length, null, author.Id));
            db.Papers.Add(paper);

            db.ReviewAssignments.Add(new ReviewAssignment(paper.Id, reviewer.Id, DateTime.UtcNow.AddDays(5), null, chair.Id));
            await db.SaveChangesAsync();

            authorId = author.Id;
            reviewerId = reviewer.Id;
            paperCode = paper.Code;
        }

        HttpClient CreateClientForExistingUser(Guid id, string email, string[] roles)
        {
            var client = factory.CreateClient();
            using var s = factory.Services.CreateScope();
            var tokenSvc = s.ServiceProvider.GetRequiredService<ITokenService>();
            var db = s.ServiceProvider.GetRequiredService<ConferenceDbContext>();
            var u = db.Users.First(x => x.Id == id);
            var token = tokenSvc.CreateAccessToken(u, roles);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.AccessToken);
            return client;
        }

        using var reviewerClient = CreateClientForExistingUser(reviewerId, "rev-dl@huce.edu.vn", [RoleNames.Reviewer]);
        var reviewerRes = await reviewerClient.GetAsync($"/api/documents/{storedDocumentId}");
        Assert.Equal(HttpStatusCode.OK, reviewerRes.StatusCode);
        var reviewerFileName = reviewerRes.Content.Headers.ContentDisposition?.FileNameStar
                               ?? reviewerRes.Content.Headers.ContentDisposition?.FileName?.Trim('"');
        Assert.Equal($"{paperCode}_v1.pdf", reviewerFileName);

        using var authorClient = CreateClientForExistingUser(authorId, "author-dl@huce.edu.vn", [RoleNames.Author]);
        var authorRes = await authorClient.GetAsync($"/api/documents/{storedDocumentId}");
        Assert.Equal(HttpStatusCode.OK, authorRes.StatusCode);
        var authorFileName = authorRes.Content.Headers.ContentDisposition?.FileNameStar
                             ?? authorRes.Content.Headers.ContentDisposition?.FileName?.Trim('"');
        Assert.Equal("NguyenVanA_HUST_Secret.pdf", authorFileName);
    }
}
