using ConferenceAI.Core.Domain.Audit;
using ConferenceAI.Core.Domain.Conferences;
using ConferenceAI.Core.Domain.Documents;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Core.Domain.Papers;
using ConferenceAI.Core.Domain.Reviews;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.Application.Common.Interfaces;

/// <summary>
/// Abstraction của DbContext được dùng bởi tầng Application.
/// Giúp Application không phụ thuộc trực tiếp vào EF Core implementation.
/// </summary>
public interface IConferenceDbContext
{
    DbSet<User> Users { get; }

    DbSet<Role> Roles { get; }

    DbSet<UserRole> UserRoles { get; }

    DbSet<EmailVerification> EmailVerifications { get; }

    DbSet<ReviewerRequest> ReviewerRequests { get; }

    // Conferences
    DbSet<Conference> Conferences { get; }

    DbSet<Topic> Topics { get; }

    DbSet<Deadline> Deadlines { get; }

    DbSet<ReviewCriterion> ReviewCriteria { get; }

    // Papers
    DbSet<Paper> Papers { get; }

    DbSet<PaperAuthor> PaperAuthors { get; }

    DbSet<PaperVersion> PaperVersions { get; }

    DbSet<PaperStatusHistory> PaperStatusHistories { get; }

    // Documents & AI Processing
    DbSet<StoredDocument> StoredDocuments { get; }

    DbSet<AIProcessingJob> AIProcessingJobs { get; }

    // Reviews & Decisions
    DbSet<ReviewAssignment> ReviewAssignments { get; }

    DbSet<Review> Reviews { get; }

    DbSet<ReviewCriteriaScore> ReviewCriteriaScores { get; }

    DbSet<Decision> Decisions { get; }

    // Audit
    DbSet<AuditLog> AuditLogs { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}