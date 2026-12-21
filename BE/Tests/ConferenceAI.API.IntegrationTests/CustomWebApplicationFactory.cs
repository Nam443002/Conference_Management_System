using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Core.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using System.Net.Http.Headers;

namespace ConferenceAI.API.IntegrationTests;

/// <summary>
/// WebApplicationFactory tùy biến hỗ trợ cấu hình host, database riêng biệt (PostgreSQL hoặc InMemory)
/// cho các kịch bản kiểm thử tích hợp (Integration Tests).
/// </summary>
public class CustomWebApplicationFactory : WebApplicationFactory<Program>
{
    private static readonly object MigrationLock = new();
    private static bool _postgresMigrated;
    private static readonly string[] AllRoles =
    [
        RoleNames.Administrator,
        RoleNames.Organizer,
        RoleNames.Reviewer,
        RoleNames.Author
    ];

    public string? CustomConnectionString { get; set; }
    public bool UseInMemoryDatabase { get; set; }
    public string InMemoryDbName { get; } = $"ConferenceAI_TestDb_{Guid.NewGuid():N}";

    public CustomWebApplicationFactory()
    {
    }

    public CustomWebApplicationFactory WithConnectionString(string connectionString)
    {
        CustomConnectionString = connectionString;
        return this;
    }

    public CustomWebApplicationFactory WithInMemoryDb(bool useInMemory = true)
    {
        UseInMemoryDatabase = useInMemory;
        return this;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Test");

        builder.UseSetting("Jwt:Issuer", "ConferenceAI.Tests");
        builder.UseSetting("Jwt:Audience", "ConferenceAI.Tests.Web");
        builder.UseSetting("Jwt:SecretKey", "test_secret_key_that_has_more_than_32_characters");
        builder.UseSetting("Jwt:ExpirationMinutes", "60");

        var connStr = CustomConnectionString ??
                      Environment.GetEnvironmentVariable("TEST_CONNECTION_STRING");

        if (!string.IsNullOrWhiteSpace(connStr))
        {
            builder.UseSetting("ConnectionStrings:DefaultConnection", connStr);
        }

        builder.ConfigureServices(services =>
        {
            var useInMemory = UseInMemoryDatabase ||
                              string.Equals(Environment.GetEnvironmentVariable("USE_IN_MEMORY_DB"), "true", StringComparison.OrdinalIgnoreCase);

            if (useInMemory)
            {
                // Gỡ bỏ toàn bộ cấu hình DbContext PostgreSQL/Npgsql và IDbContextOptionsConfiguration
                var descriptorsToRemove = services
                    .Where(d =>
                        d.ServiceType == typeof(DbContextOptions<ConferenceDbContext>) ||
                        d.ServiceType == typeof(DbContextOptions) ||
                        d.ServiceType == typeof(ConferenceDbContext) ||
                        d.ServiceType == typeof(IConferenceDbContext) ||
                        d.ServiceType == typeof(IDbContextOptionsConfiguration<ConferenceDbContext>) ||
                        (d.ServiceType.Namespace?.StartsWith("Npgsql", StringComparison.Ordinal) == true) ||
                        (d.ImplementationType?.Namespace?.StartsWith("Npgsql", StringComparison.Ordinal) == true))
                    .ToList();

                foreach (var descriptor in descriptorsToRemove)
                {
                    services.Remove(descriptor);
                }

                // Thay thế bằng DbContext InMemory cô lập với internal service provider riêng
                var inMemoryProvider = new ServiceCollection()
                    .AddEntityFrameworkInMemoryDatabase()
                    .BuildServiceProvider();

                services.AddDbContext<ConferenceDbContext>(options =>
                {
                    options.UseInMemoryDatabase(InMemoryDbName);
                    options.UseInternalServiceProvider(inMemoryProvider);
                });

                services.AddScoped<IConferenceDbContext>(provider =>
                    provider.GetRequiredService<ConferenceDbContext>());
            }
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);

        var useInMemory = UseInMemoryDatabase ||
                          string.Equals(Environment.GetEnvironmentVariable("USE_IN_MEMORY_DB"), "true", StringComparison.OrdinalIgnoreCase);

        if (useInMemory)
        {
            using var scope = host.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
            db.Database.EnsureCreated();
            SeedRoles(db);
        }
        else
        {
            lock (MigrationLock)
            {
                if (!_postgresMigrated)
                {
                    using var scope = host.Services.CreateScope();
                    var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
                    if (db.Database.HasPendingModelChanges())
                    {
                        var diagnostics = DescribePendingModelChanges(db);
                        throw new InvalidOperationException(
                            $"Pending model changes detected on {Environment.OSVersion}:\n{diagnostics}");
                    }
                    db.Database.Migrate();
                    SeedRoles(db);

                    _postgresMigrated = true;
                }
            }
        }

        return host;
    }

    /// <summary>
    /// Tạo HttpClient đã được gắn JWT Token hợp lệ với các quyền chỉ định.
    /// </summary>
    public HttpClient CreateAuthenticatedClient(
        string[] roles,
        string fullName = "Test User",
        string email = "testuser@huce.edu.vn")
    {
        var client = CreateClient();
        using var scope = Services.CreateScope();
        var tokenService = scope.ServiceProvider.GetRequiredService<ITokenService>();

        var user = new User(
            fullName,
            email,
            "Hashed_password_test_123",
            "HUCE",
            "Vietnam");

        var tokenResult = tokenService.CreateAccessToken(user, roles);
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", tokenResult.AccessToken);

        return client;
    }

    /// <summary>
    /// Lưu User thật (mặc định đã xác thực email / Active) và UserRole vào DB của factory,
    /// rồi trả HttpClient kèm JWT hợp lệ mang đúng UserId và các role chỉ định.
    /// </summary>
    public async Task<TestUserContext> CreatePersistedUserClientAsync(
        string[] roles,
        string? fullName = null,
        string? email = null,
        string organization = "HUCE Test University",
        string country = "Vietnam",
        bool verifyEmail = true)
    {
        if (roles.Length == 0)
        {
            throw new ArgumentException("Cần ít nhất một vai trò.", nameof(roles));
        }

        var client = CreateClient();
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var resolvedEmail = (email ?? $"user_{roles[0].ToLowerInvariant()}_{suffix}@test.local")
            .Trim()
            .ToLowerInvariant();
        var resolvedName = fullName ?? $"Test {roles[0]} {suffix}";

        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
        var tokenService = scope.ServiceProvider.GetRequiredService<ITokenService>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<ConferenceAI.Utilities.Security.IPasswordHasherService>();

        SeedRoles(db);

        var roleEntities = await db.Roles
            .IgnoreQueryFilters()
            .Where(r => roles.Contains(r.Name))
            .ToListAsync();

        var missingRoles = roles.Except(roleEntities.Select(r => r.Name), StringComparer.Ordinal).ToList();
        if (missingRoles.Count > 0)
        {
            throw new InvalidOperationException($"Thiếu role trong DB: {string.Join(", ", missingRoles)}");
        }

        var user = new User(
            resolvedName,
            resolvedEmail,
            passwordHasher.Hash("StrongTest@123"),
            organization,
            country);

        if (verifyEmail)
        {
            user.VerifyEmail();
        }

        db.Users.Add(user);
        foreach (var role in roleEntities)
        {
            db.UserRoles.Add(new UserRole(user.Id, role.Id));
        }

        await db.SaveChangesAsync();

        var tokenResult = tokenService.CreateAccessToken(user, roles);
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", tokenResult.AccessToken);

        return new TestUserContext(user.Id, user.Email, user.FullName, roles, client);
    }

    private static void SeedRoles(ConferenceDbContext db)
    {
        var changed = false;
        foreach (var roleName in AllRoles)
        {
            if (!db.Roles.IgnoreQueryFilters().Any(r => r.Name == roleName))
            {
                db.Roles.Add(new Role(roleName, $"Seeded {roleName} role"));
                changed = true;
            }
        }

        if (changed)
        {
            db.SaveChanges();
        }
    }

    /// <summary>
    /// Thực thi một hành động với ConferenceDbContext trong scope riêng.
    /// </summary>
    public async Task ExecuteDbContextAsync(Func<ConferenceDbContext, Task> action)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
        await action(db);
    }

    /// <summary>
    /// Thực thi và nhận kết quả từ ConferenceDbContext trong scope riêng.
    /// </summary>
    public async Task<T> ExecuteDbContextAsync<T>(Func<ConferenceDbContext, Task<T>> action)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
        return await action(db);
    }

    private static string DescribePendingModelChanges(ConferenceDbContext db)
    {
        var migrationsAssembly = db.GetService<IMigrationsAssembly>();
        var modelDiffer = db.GetService<IMigrationsModelDiffer>();
        var modelRuntimeInitializer = db.GetService<IModelRuntimeInitializer>();
        var designTimeModel = db.GetService<IDesignTimeModel>().Model;

        var snapshotType = migrationsAssembly.ModelSnapshot?.GetType().FullName ?? "<null>";
        var snapshotModel = migrationsAssembly.ModelSnapshot?.Model;
        if (snapshotModel is not null)
        {
            try
            {
                if (snapshotModel is IMutableModel mutableSnapshot)
                {
                    snapshotModel = mutableSnapshot.FinalizeModel();
                }

                snapshotModel = modelRuntimeInitializer.Initialize(snapshotModel);
            }
            catch (InvalidOperationException)
            {
                // Already finalized and initialized by HasPendingModelChanges().
            }
        }

        // Also inspect the fresh snapshot model if needed, and compare against design-time model.
        var diffs = modelDiffer.GetDifferences(
            snapshotModel?.GetRelationalModel(),
            designTimeModel.GetRelationalModel());

        var lines = new List<string>
        {
            $"Runtime={Environment.Version}, EF={typeof(DbContext).Assembly.GetName().Version}, NpgsqlProvider={db.Database.ProviderName}",
            $"SnapshotType={snapshotType}, SnapshotEntities={snapshotModel?.GetEntityTypes().Count() ?? -1}, DesignTimeEntities={designTimeModel.GetEntityTypes().Count()}",
            $"MigrationsCount={migrationsAssembly.Migrations.Count}, DiffCount={diffs.Count}"
        };

        foreach (var op in diffs.Take(30))
        {
            var props = op.GetType()
                .GetProperties(System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.Instance)
                .Where(p => p.Name is "Table" or "Schema" or "Name" or "Column" or "ColumnType" or "ClrType" or "IsNullable" or "IsUnique" or "MaxLength" or "DefaultValue" or "Filter" or "PrincipalTable")
                .Select(p =>
                {
                    try { return $"{p.Name}={p.GetValue(op)}"; }
                    catch { return $"{p.Name}=<err>"; }
                })
                .ToList();

            var oldColProp = op.GetType().GetProperty("OldColumn");
            if (oldColProp?.GetValue(op) is { } oldCol)
            {
                var oldProps = oldCol.GetType()
                    .GetProperties(System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.Instance)
                    .Where(p => p.Name is "ColumnType" or "ClrType" or "IsNullable" or "MaxLength" or "DefaultValue")
                    .Select(p =>
                    {
                        try { return $"Old.{p.Name}={p.GetValue(oldCol)}"; }
                        catch { return $"Old.{p.Name}=<err>"; }
                    });
                props.AddRange(oldProps);
            }

            lines.Add($"- {op.GetType().Name}: {string.Join(", ", props)}");
        }

        // Fallback if relational model diff is empty (e.g. annotation-only change or provider mismatch)
        if (diffs.Count == 0 && snapshotModel is not null)
        {
            var snapshotEntities = snapshotModel.GetEntityTypes().Select(e => e.Name).OrderBy(n => n).ToList();
            var designEntities = designTimeModel.GetEntityTypes().Select(e => e.Name).OrderBy(n => n).ToList();
            lines.Add($"SnapshotOnlyEntities=[{string.Join(", ", snapshotEntities.Except(designEntities))}]");
            lines.Add($"DesignOnlyEntities=[{string.Join(", ", designEntities.Except(snapshotEntities))}]");
            lines.Add($"SnapshotAnnotations=[{string.Join(", ", snapshotModel.GetAnnotations().Select(a => $"{a.Name}={a.Value}"))}]");
            lines.Add($"DesignAnnotations=[{string.Join(", ", designTimeModel.GetAnnotations().Select(a => $"{a.Name}={a.Value}"))}]");
        }

        return string.Join(Environment.NewLine, lines);
    }
}

public sealed record TestUserContext(
    Guid UserId,
    string Email,
    string FullName,
    string[] Roles,
    HttpClient Client) : IDisposable
{
    public void Dispose() => Client.Dispose();
}
