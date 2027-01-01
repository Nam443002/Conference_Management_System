using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.API.IntegrationTests;

public sealed class DocumentAIDependencyTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public DocumentAIDependencyTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public void DocumentAIServices_AreRegistered()
    {
        using var scope = _factory.Services.CreateScope();
        var provider = scope.ServiceProvider;

        Assert.NotNull(provider.GetRequiredService<IFileStorageService>());
        Assert.NotNull(provider.GetRequiredService<IDocumentAccessService>());
        Assert.NotNull(provider.GetRequiredService<IPdfOcrService>());
        Assert.NotNull(provider.GetRequiredService<IPdfTextExtractor>());
        Assert.NotNull(provider.GetRequiredService<IDocumentAIAnalyzer>());
        Assert.NotNull(provider.GetRequiredService<IAIProcessingJobService>());
    }

    [Fact]
    public void DocumentAIServices_AllowDockerHostInternalOllamaUrl()
    {
        using var baseFactory = new CustomWebApplicationFactory().WithInMemoryDb();
        using var dockerFactory = baseFactory.WithWebHostBuilder(builder =>
            builder.UseSetting(
                "Ollama:BaseUrl",
                "http://host.docker.internal:11434"));

        using var scope = dockerFactory.Services.CreateScope();
        var analyzer = scope.ServiceProvider.GetRequiredService<IDocumentAIAnalyzer>();

        Assert.NotNull(analyzer);
    }

    [Fact]
    public void DocumentAIServices_RejectExternalOllamaUrl()
    {
        using var baseFactory = new CustomWebApplicationFactory().WithInMemoryDb();
        using var externalFactory = baseFactory.WithWebHostBuilder(builder =>
            builder.UseSetting(
                "Ollama:BaseUrl",
                "https://api.example.com"));

        Assert.Throws<InvalidOperationException>(() => _ = externalFactory.Services);
    }
}
