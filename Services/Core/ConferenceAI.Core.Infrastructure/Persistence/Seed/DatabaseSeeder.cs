using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Domain.Identity;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.Infrastructure.Persistence.Seed;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(
        ConferenceDbContext dbContext,
        CancellationToken cancellationToken = default)
    {
        await dbContext.Database.MigrateAsync(cancellationToken);

        var roleNames = new[]
        {
            RoleNames.Administrator,
            RoleNames.Organizer,
            RoleNames.Author,
            RoleNames.Reviewer
        };

        foreach (var roleName in roleNames)
        {
            var exists = await dbContext.Roles
                .IgnoreQueryFilters()
                .AnyAsync(
                    role => role.Name == roleName,
                    cancellationToken);

            if (!exists)
            {
                dbContext.Roles.Add(new Role(roleName));
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }
}