using ConferenceAI.Core.Domain.Audit;
using ConferenceAI.Core.Domain.Conferences;
using ConferenceAI.Core.Domain.Identity;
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

    DbSet<Conference> Conferences { get; }

    DbSet<Topic> Topics { get; }

    DbSet<Deadline> Deadlines { get; }

    DbSet<AuditLog> AuditLogs { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
