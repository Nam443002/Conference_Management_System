using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Core.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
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
            else
            {
                lock (MigrationLock)
                {
                    if (!_postgresMigrated)
                    {
                        using var sp = services.BuildServiceProvider();
                        using var scope = sp.CreateScope();
                        var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
                        db.Database.Migrate();

                        if (!db.Roles.Any(r => r.Name == RoleNames.Author))
                        {
                            db.Roles.Add(new Role(RoleNames.Author, "Default author role"));
                            db.SaveChanges();
                        }

                        _postgresMigrated = true;
                    }
                }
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

            if (!db.Roles.Any(r => r.Name == RoleNames.Author))
            {
                db.Roles.Add(new Role(RoleNames.Author, "Default author role"));
                db.SaveChanges();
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
}
