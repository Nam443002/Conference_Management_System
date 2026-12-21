using ConferenceAI.Constants.Authorization;
using Microsoft.EntityFrameworkCore;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

public class AuthIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public AuthIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Register_DuplicateEmail_ReturnsOkWithoutCreatingDuplicateUser()
    {
        using var client = _factory.CreateClient();
        var email = $"dup_{Guid.NewGuid():N}@huce.edu.vn";
        var payload = new
        {
            fullName = "Test User",
            email,
            password = "StrongPassword@123",
            confirmPassword = "StrongPassword@123",
            organization = "HUCE",
            country = "Vietnam",
            acceptTerms = true
        };

        var first = await client.PostAsJsonAsync("/api/auth/register", payload);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        var second = await client.PostAsJsonAsync("/api/auth/register", payload);
        var userCount = await _factory.ExecuteDbContextAsync(db =>
            db.Users.CountAsync(u => u.Email == email));
        Assert.Equal(1, userCount);
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(second);
        Assert.True(body.Success);
    }

    [Fact]
    public async Task Register_DuplicateEmailWhenUserIsActive_ReturnsBadRequestWithEmailExists()
    {
        using var existing = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var client = _factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            fullName = "Duplicate Active User",
            email = existing.Email,
            password = "StrongPassword@123",
            confirmPassword = "StrongPassword@123",
            organization = "HUCE",
            country = "Vietnam",
            acceptTerms = true
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(response);
        Assert.False(body.Success);
        Assert.Contains("EMAIL_EXISTS", body.Errors!);
    }

    [Fact]
    public async Task Register_WeakPassword_ReturnsBadRequest()
    {
        using var client = _factory.CreateClient();
        var payload = new
        {
            fullName = "Weak Pass User",
            email = $"weak_{Guid.NewGuid():N}@huce.edu.vn",
            password = "123",
            affiliation = "HUCE",
            country = "Vietnam"
        };

        var response = await client.PostAsJsonAsync("/api/auth/register", payload);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(response);
        Assert.False(body.Success);
    }

    [Fact]
    public async Task Register_MissingRequiredFields_ReturnsBadRequest()
    {
        using var client = _factory.CreateClient();
        var payload = new { email = "", password = "" };

        var response = await client.PostAsJsonAsync("/api/auth/register", payload);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Login_UnverifiedEmail_ReturnsBadRequestOrUnauthorized()
    {
        using var client = _factory.CreateClient();
        var email = $"unverified_{Guid.NewGuid():N}@huce.edu.vn";
        await client.PostAsJsonAsync("/api/auth/register", new
        {
            fullName = "Unverified User",
            email,
            password = "StrongPassword@123",
            affiliation = "HUCE",
            country = "Vietnam"
        });

        var loginResp = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email,
            password = "StrongPassword@123"
        });

        Assert.True(
            loginResp.StatusCode == HttpStatusCode.BadRequest ||
            loginResp.StatusCode == HttpStatusCode.Unauthorized,
            $"Expected 400 or 401 for unverified email, got {loginResp.StatusCode}");

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(loginResp);
        Assert.False(body.Success);
    }

    [Fact]
    public async Task Login_WrongPassword_ReturnsBadRequestOrUnauthorized()
    {
        using var client = _factory.CreateClient();
        var email = $"wrongpass_{Guid.NewGuid():N}@huce.edu.vn";
        await client.PostAsJsonAsync("/api/auth/register", new
        {
            fullName = "Wrong Pass User",
            email,
            password = "StrongPassword@123",
            affiliation = "HUCE",
            country = "Vietnam"
        });

        var loginResp = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email,
            password = "WrongPassword@999"
        });

        Assert.True(
            loginResp.StatusCode == HttpStatusCode.BadRequest ||
            loginResp.StatusCode == HttpStatusCode.Unauthorized,
            $"Expected 400 or 401 for wrong password, got {loginResp.StatusCode}");

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(loginResp);
        Assert.False(body.Success);
    }

    [Fact]
    public async Task VerifyEmail_InvalidToken_ReturnsBadRequest()
    {
        using var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/verify-email", new
        {
            email = "nonexistent@huce.edu.vn",
            token = "invalid-token-123"
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(response);
        Assert.False(body.Success);
    }

    [Fact]
    public async Task ForgotPassword_And_ResetPassword_InvalidToken_ReturnsExpectedStatus()
    {
        using var client = _factory.CreateClient();
        var forgotResp = await client.PostAsJsonAsync("/api/auth/forgot-password", new
        {
            email = $"forgot_{Guid.NewGuid():N}@huce.edu.vn"
        });

        Assert.Equal(HttpStatusCode.OK, forgotResp.StatusCode);
        var forgotBody = await IntegrationTestHelpers.ReadApiResponseAsync<object>(forgotResp);
        Assert.True(forgotBody.Success);

        var resetResp = await client.PostAsJsonAsync("/api/auth/reset-password", new
        {
            email = "nonexistent@huce.edu.vn",
            token = "invalid-reset-token",
            newPassword = "NewStrongPassword@123"
        });

        Assert.Equal(HttpStatusCode.BadRequest, resetResp.StatusCode);
        var resetBody = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resetResp);
        Assert.False(resetBody.Success);
    }

    [Fact]
    public async Task GetMe_WithoutToken_ReturnsUnauthorized()
    {
        using var client = _factory.CreateClient();
        var response = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task PutProfile_WithoutToken_ReturnsUnauthorized()
    {
        using var client = _factory.CreateClient();
        var response = await client.PutAsJsonAsync("/api/auth/profile", new
        {
            fullName = "Updated Name",
            affiliation = "HUCE",
            country = "Vietnam"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task ChangePassword_WithoutToken_ReturnsUnauthorized()
    {
        using var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/change-password", new
        {
            currentPassword = "OldPassword@123",
            newPassword = "NewPassword@123"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}

