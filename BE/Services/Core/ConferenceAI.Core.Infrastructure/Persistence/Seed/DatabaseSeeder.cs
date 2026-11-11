using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Utilities.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace ConferenceAI.Core.Infrastructure.Persistence.Seed;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(
        ConferenceDbContext dbContext,
        IPasswordHasherService passwordHasher,
        IConfiguration configuration,
        ILogger? logger = null,
        CancellationToken cancellationToken = default)
    {
        await dbContext.Database.MigrateAsync(cancellationToken);

        // ── Seed Roles ─────────────────────────────────────────────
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

        // ── Resolve seed password ───────────────────────────────────
        // Ưu tiên: configuration["Seed:DefaultPassword"]
        //          → env var Seed__DefaultPassword
        //          → bỏ qua seed User nếu không được cấu hình
        var defaultPassword =
            configuration["Seed:DefaultPassword"]
            ?? Environment.GetEnvironmentVariable("Seed__DefaultPassword");

        if (string.IsNullOrWhiteSpace(defaultPassword))
        {
            logger?.LogWarning(
                "Seed:DefaultPassword chưa được cấu hình. " +
                "Bỏ qua bước tạo tài khoản mẫu. " +
                "Hãy đặt 'Seed:DefaultPassword' hoặc env var 'Seed__DefaultPassword'.");
            return;
        }

        // ── Seed Sample Users (batch) ───────────────────────────────
        var seedUsers = new[]
        {
            (Email: "admin@conference.ai",
             FullName: "Administrator",
             Role: RoleNames.Administrator),

            (Email: "organizer@conference.ai",
             FullName: "Organizer",
             Role: RoleNames.Organizer),

            (Email: "author@conference.ai",
             FullName: "Author",
             Role: RoleNames.Author),

            (Email: "reviewer@conference.ai",
             FullName: "Reviewer",
             Role: RoleNames.Reviewer)
        };

        var passwordHash = passwordHasher.Hash(defaultPassword);

        // Lấy tất cả role một lần để dùng trong vòng lặp (tránh N query).
        var roles = await dbContext.Roles
            .IgnoreQueryFilters()
            .Where(r => roleNames.Contains(r.Name))
            .ToDictionaryAsync(r => r.Name, cancellationToken);

        // Batch: thêm tất cả User và UserRole trước, chỉ SaveChanges một lần ở cuối.
        var pendingUserRoles = new List<(Guid UserId, string RoleName)>();

        foreach (var (email, fullName, roleName) in seedUsers)
        {
            var userExists = await dbContext.Users
                .IgnoreQueryFilters()
                .AnyAsync(
                    u => u.Email == email,
                    cancellationToken);

            if (userExists)
            {
                continue;
            }

            var user = new User(
                fullName: fullName,
                email: email,
                passwordHash: passwordHash,
                organization: "ConferenceAI",
                country: "Vietnam");

            // Kích hoạt tài khoản (bỏ qua xác minh email cho seed data).
            user.VerifyEmail();

            dbContext.Users.Add(user);
            pendingUserRoles.Add((user.Id, roleName));
        }

        // Lưu tất cả User mới trong một lần để có Id trước khi gắn UserRole.
        if (pendingUserRoles.Count > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);

            // Gắn role cho tất cả user mới trong một batch.
            foreach (var (userId, roleName) in pendingUserRoles)
            {
                if (roles.TryGetValue(roleName, out var role))
                {
                    dbContext.UserRoles.Add(new UserRole(userId, role.Id));
                }
            }

            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }
}