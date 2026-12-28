using ConferenceAI.Core.Infrastructure.FileStorage;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Text;

namespace ConferenceAI.Infrastructure.Tests;

public sealed class DatabaseFileStorageServiceTests
{
    [Fact]
    public async Task SaveGetDelete_PersistsAndCleansMetadataInDatabase()
    {
        var tempDir = Path.Combine(Path.GetTempPath(), $"conferenceai-storage-{Guid.NewGuid():N}");
        var dbName = Guid.NewGuid().ToString("N");
        var services = new ServiceCollection();
        services.AddDbContext<ConferenceDbContext>(options =>
            options.UseInMemoryDatabase(dbName));

        using var provider = services.BuildServiceProvider();
        var inner = new LocalFileStorageService(tempDir, 1024 * 1024);
        var storage = new DatabaseFileStorageService(
            inner,
            provider.GetRequiredService<IServiceScopeFactory>());
        var ownerId = Guid.NewGuid();
        var bytes = Encoding.ASCII.GetBytes("%PDF-1.7\nhello");

        try
        {
            await using var input = new MemoryStream(bytes);
            var stored = await storage.SavePdfAsync(
                new UploadedFileDto("sample.pdf", "application/pdf", bytes.Length, input),
                ownerId);

            using (var scope = provider.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
                var row = await db.StoredDocuments.SingleOrDefaultAsync(x => x.FileId == stored.Id);
                Assert.NotNull(row);
                Assert.Equal("sample.pdf", row.OriginalFileName);
                Assert.Equal(ownerId, row.OwnerId);
            }

            var fetched = await storage.GetAsync(stored.Id, ownerId);
            Assert.NotNull(fetched);
            Assert.Equal("sample.pdf", fetched.OriginalFileName);
            Assert.Null(await storage.GetAsync(stored.Id, Guid.NewGuid()));

            await storage.DeleteAsync(stored.Id, ownerId);

            Assert.Null(await storage.GetAsync(stored.Id, ownerId));
            using (var scope = provider.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ConferenceDbContext>();
                Assert.False(await db.StoredDocuments.AnyAsync(x => x.FileId == stored.Id));
            }
        }
        finally
        {
            if (Directory.Exists(tempDir))
            {
                Directory.Delete(tempDir, recursive: true);
            }
        }
    }

    [Fact]
    public void ModelSnapshot_HasNoPendingModelChanges()
    {
        var options = new DbContextOptionsBuilder<ConferenceDbContext>()
            .UseNpgsql("Host=localhost;Database=conference_ai_test;Username=u;Password=p")
            .Options;

        using var db = new ConferenceDbContext(options);

        Assert.False(db.Database.HasPendingModelChanges());
    }
}
