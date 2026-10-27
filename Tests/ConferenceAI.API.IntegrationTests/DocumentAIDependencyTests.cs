using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.InfrastructureBase.FileStorage;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.API.IntegrationTests;

public sealed class DocumentAIDependencyTests
{
    [Fact]
    public void DocumentAIServices_AreRegistered()
    {
        using var factory = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Test");
                builder.UseSetting(
                    "Jwt:Issuer",
                    "ConferenceAI.Tests");
                builder.UseSetting(
                    "Jwt:Audience",
                    "ConferenceAI.Tests.Web");
                builder.UseSetting(
                    "Jwt:SecretKey",
                    "test_secret_key_that_has_more_than_32_characters");
            });

        using var scope = factory.Services.CreateScope();
        var provider = scope.ServiceProvider;

        Assert.NotNull(provider.GetRequiredService<IFileStorageService>());
        Assert.NotNull(provider.GetRequiredService<IPdfTextExtractor>());
        Assert.NotNull(provider.GetRequiredService<IDocumentAIAnalyzer>());
        Assert.NotNull(provider.GetRequiredService<IAIProcessingJobService>());
    }
}
