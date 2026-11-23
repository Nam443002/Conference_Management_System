using ConferenceAI.Core.Application.AIProcessing.Interfaces;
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
        Assert.NotNull(provider.GetRequiredService<IPdfTextExtractor>());
        Assert.NotNull(provider.GetRequiredService<IDocumentAIAnalyzer>());
        Assert.NotNull(provider.GetRequiredService<IAIProcessingJobService>());
    }
}
