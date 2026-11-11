using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Domain.Identity;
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

    protected override void OnModelCreating(
        ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.ApplyConfigurationsFromAssembly(
            typeof(ConferenceDbContext).Assembly);
    }
}
