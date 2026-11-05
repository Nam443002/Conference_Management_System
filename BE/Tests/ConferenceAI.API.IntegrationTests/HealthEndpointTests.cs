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

                    builder.UseSetting(
                        "Jwt:Issuer",
                        "ConferenceAI.Tests");

                    builder.UseSetting(
                        "Jwt:Audience",
                        "ConferenceAI.Tests.Web");

                    builder.UseSetting(
                        "Jwt:SecretKey",
                        "test_secret_key_that_has_more_than_32_characters");

                    builder.UseSetting(
                        "Jwt:ExpirationMinutes",
                        "60");
                });

        using var client = factory.CreateClient();

        var response = await client.GetAsync(
            "/api/health");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);
    }
}