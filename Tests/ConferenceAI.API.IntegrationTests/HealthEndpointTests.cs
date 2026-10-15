using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using System.Net;

namespace ConferenceAI.API.IntegrationTests;

public class HealthEndpointTests
{
    [Fact]
    public async Task HealthEndpoint_ReturnsOk()
    {
        await using var factory =
            new WebApplicationFactory<Program>()
                .WithWebHostBuilder(builder =>
                {
                    builder.UseEnvironment("Test");
                });

        using var client = factory.CreateClient();

        var response = await client.GetAsync(
            "/api/health");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);
    }
}