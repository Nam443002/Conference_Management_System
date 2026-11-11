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

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
