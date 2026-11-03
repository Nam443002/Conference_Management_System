using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Core.Infrastructure.Authentication;
using Microsoft.Extensions.Options;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

namespace ConferenceAI.Infrastructure.Tests;

public class JwtTokenServiceTests
{
    private readonly JwtTokenService _service;

    public JwtTokenServiceTests()
    {
        var options = Options.Create(
            new JwtOptions
            {
                Issuer = "ConferenceAI.Tests",
                Audience = "ConferenceAI.Tests.Web",
                SecretKey =
                    "test_secret_key_that_has_more_than_32_characters",
                ExpirationMinutes = 60
            });

        _service = new JwtTokenService(options);
    }

    [Fact]
    public void CreateAccessToken_ReturnsToken()
    {
        var user = CreateUser();

        var result = _service.CreateAccessToken(
            user,
            new[] { "Author" });

        Assert.False(
            string.IsNullOrWhiteSpace(
                result.AccessToken));

        Assert.True(
            result.ExpiresAt >
            DateTime.UtcNow);
    }

    [Fact]
    public void CreateAccessToken_ContainsUserAndRoleClaims()
    {
        var user = CreateUser();

        var result = _service.CreateAccessToken(
            user,
            new[] { "Author", "Reviewer" });

        var jwt =
            new JwtSecurityTokenHandler()
                .ReadJwtToken(
                    result.AccessToken);

        Assert.Contains(
            jwt.Claims,
            claim =>
                claim.Type ==
                    ClaimTypes.NameIdentifier &&
                claim.Value ==
                    user.Id.ToString());

        Assert.Contains(
            jwt.Claims,
            claim =>
                claim.Type ==
                    ClaimTypes.Role &&
                claim.Value == "Author");

        Assert.Contains(
            jwt.Claims,
            claim =>
                claim.Type ==
                    ClaimTypes.Role &&
                claim.Value == "Reviewer");
    }

    private static User CreateUser()
    {
        return new User(
            "Nguyen Van A",
            "author@example.com",
            "hashed-password",
            "HUCE",
            "Vietnam");
    }
}