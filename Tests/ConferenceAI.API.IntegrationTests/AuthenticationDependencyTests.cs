using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Infrastructure.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.API.IntegrationTests;

public class AuthenticationDependencyTests
{
    [Fact]
    public void AuthenticationServices_AreRegistered()
    {
        using var factory =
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

        using var scope =
            factory.Services.CreateScope();

        var tokenService =
            scope.ServiceProvider
                .GetRequiredService<ITokenService>();

        var currentUserService =
            scope.ServiceProvider
                .GetRequiredService<ICurrentUserService>();

        Assert.IsType<JwtTokenService>(
            tokenService);

        Assert.IsType<CurrentUserService>(
            currentUserService);
    }
}