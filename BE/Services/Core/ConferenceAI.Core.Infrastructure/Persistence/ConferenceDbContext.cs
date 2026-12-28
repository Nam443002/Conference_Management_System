using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Domain.Audit;
using ConferenceAI.Core.Domain.Conferences;
using ConferenceAI.Core.Domain.Documents;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Core.Domain.Papers;
using ConferenceAI.Core.Domain.Reviews;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.Infrastructure.Persistence;

public class ConferenceDbContext : DbContext, IConferenceDbContext
{
    public ConferenceDbContext(
        DbContextOptions<ConferenceDbContext> options)
        : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();

    public DbSet<Role> Roles => Set<Role>();

    public DbSet<UserRole> UserRoles => Set<UserRole>();

    public DbSet<EmailVerification> EmailVerifications =>
        Set<EmailVerification>();

    public DbSet<ReviewerRequest> ReviewerRequests =>
        Set<ReviewerRequest>();

    // Conferences
    public DbSet<Conference> Conferences => Set<Conference>();

    public DbSet<Topic> Topics => Set<Topic>();

    public DbSet<Deadline> Deadlines => Set<Deadline>();

    public DbSet<ReviewCriterion> ReviewCriteria => Set<ReviewCriterion>();

    // Papers
    public DbSet<Paper> Papers => Set<Paper>();

    public DbSet<PaperAuthor> PaperAuthors => Set<PaperAuthor>();

    public DbSet<PaperVersion> PaperVersions => Set<PaperVersion>();

    public DbSet<PaperStatusHistory> PaperStatusHistories => Set<PaperStatusHistory>();

    // Documents & AI Processing
    public DbSet<StoredDocument> StoredDocuments => Set<StoredDocument>();

    public DbSet<AIProcessingJob> AIProcessingJobs => Set<AIProcessingJob>();

    // Reviews & Decisions
    public DbSet<ReviewAssignment> ReviewAssignments => Set<ReviewAssignment>();

    public DbSet<Review> Reviews => Set<Review>();

    public DbSet<ReviewCriteriaScore> ReviewCriteriaScores => Set<ReviewCriteriaScore>();

    public DbSet<Decision> Decisions => Set<Decision>();

    // Audit
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(
        ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.ApplyConfigurationsFromAssembly(
            typeof(ConferenceDbContext).Assembly);
    }
}