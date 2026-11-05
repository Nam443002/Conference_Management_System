using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Domain.Audit;
using ConferenceAI.Core.Domain.Conferences;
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

    public DbSet<Conference> Conferences =>
        Set<Conference>();

    public DbSet<Topic> Topics =>
        Set<Topic>();

    public DbSet<Deadline> Deadlines =>
        Set<Deadline>();

    public DbSet<AuditLog> AuditLogs =>
        Set<AuditLog>();

    protected override void OnModelCreating(
        ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.ApplyConfigurationsFromAssembly(
            typeof(ConferenceDbContext).Assembly);
    }
}
