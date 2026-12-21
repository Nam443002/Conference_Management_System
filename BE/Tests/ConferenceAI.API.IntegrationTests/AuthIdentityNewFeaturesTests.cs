using ConferenceAI.Constants.Authorization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

public class AuthIdentityNewFeaturesTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    // Minimal valid PNG header (8-byte signature + filler)
    private static readonly byte[] MinimalValidPng = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D];

    public AuthIdentityNewFeaturesTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static MultipartFormDataContent CreateUploadForm(byte[] bytes, string fileName, string contentType)
    {
        var form = new MultipartFormDataContent();
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        form.Add(content, "file", fileName);
        return form;
    }

    // ------------------------------------------------------------------
    // Avatar upload / get / delete
    // ------------------------------------------------------------------

    [Fact]
    public async Task UploadAvatar_ValidPng_SucceedsCanFetchAndDelete()
    {
        using var user = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var form = CreateUploadForm(MinimalValidPng, "avatar.png", "image/png");

        var uploadResp = await user.Client.PostAsync("/api/auth/avatar", form);
        Assert.Equal(HttpStatusCode.OK, uploadResp.StatusCode);

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(uploadResp);
        Assert.True(body.Success);
        var avatarUrl = body.Data.GetProperty("avatarUrl").GetString();
        Assert.StartsWith("/api/auth/avatars/", avatarUrl);

        var fetchResp = await user.Client.GetAsync(avatarUrl);
        Assert.Equal(HttpStatusCode.OK, fetchResp.StatusCode);

        var delResp = await user.Client.DeleteAsync("/api/auth/avatar");
        Assert.Equal(HttpStatusCode.OK, delResp.StatusCode);
    }

    [Fact]
    public async Task UploadAvatar_InvalidExtension_ReturnsBadRequest()
    {
        using var user = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var form = CreateUploadForm(MinimalValidPng, "avatar.gif", "image/gif");

        var resp = await user.Client.PostAsync("/api/auth/avatar", form);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.Contains("AVATAR_INVALID_FORMAT", body.Errors!);
    }

    [Fact]
    public async Task UploadAvatar_FakePngMagicBytes_ReturnsBadRequest()
    {
        using var user = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var form = CreateUploadForm("not-a-png-file"u8.ToArray(), "fake.png", "image/png");

        var resp = await user.Client.PostAsync("/api/auth/avatar", form);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.Contains("AVATAR_INVALID_SIGNATURE", body.Errors!);
    }

    [Fact]
    public async Task UploadAvatar_Exceeds5Mb_ReturnsBadRequest()
    {
        using var user = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var oversized = new byte[5 * 1024 * 1024 + 1];
        MinimalValidPng.CopyTo(oversized, 0);
        using var form = CreateUploadForm(oversized, "big.png", "image/png");

        var resp = await user.Client.PostAsync("/api/auth/avatar", form);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.Contains("AVATAR_TOO_LARGE", body.Errors!);
    }

    // ------------------------------------------------------------------
    // Academic proof upload / access / delete
    // ------------------------------------------------------------------

    [Fact]
    public async Task AcademicProof_ValidPdf_EnforcesAccessAndAllowsDelete()
    {
        using var owner = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var otherAuthor = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        using var reviewer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Reviewer });
        using var organizer = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Organizer });
        using var admin = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Administrator });

        using var form = CreateUploadForm(IntegrationTestHelpers.CreateMinimalValidPdfBytes(), "degree.pdf", "application/pdf");
        var uploadResp = await owner.Client.PostAsync("/api/auth/academic-proof", form);
        Assert.Equal(HttpStatusCode.OK, uploadResp.StatusCode);

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(uploadResp);
        Assert.True(body.Data.GetProperty("hasAcademicProof").GetBoolean());

        Assert.Equal(HttpStatusCode.OK, (await owner.Client.GetAsync($"/api/auth/academic-proof/{owner.UserId}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await organizer.Client.GetAsync($"/api/auth/academic-proof/{owner.UserId}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.Client.GetAsync($"/api/auth/academic-proof/{owner.UserId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await otherAuthor.Client.GetAsync($"/api/auth/academic-proof/{owner.UserId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await reviewer.Client.GetAsync($"/api/auth/academic-proof/{owner.UserId}")).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await owner.Client.DeleteAsync("/api/auth/academic-proof")).StatusCode);
    }

    [Fact]
    public async Task UploadAcademicProof_InvalidFormatAndOversized_ReturnBadRequest()
    {
        using var owner = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });

        using var wrongFormat = CreateUploadForm("docx content"u8.ToArray(), "degree.docx", "application/octet-stream");
        var fmtResp = await owner.Client.PostAsync("/api/auth/academic-proof", wrongFormat);
        Assert.Equal(HttpStatusCode.BadRequest, fmtResp.StatusCode);
        var fmtBody = await IntegrationTestHelpers.ReadApiResponseAsync<object>(fmtResp);
        Assert.Contains("ACADEMIC_PROOF_INVALID_FORMAT", fmtBody.Errors!);

        var oversized = new byte[10 * 1024 * 1024 + 1];
        IntegrationTestHelpers.CreateMinimalValidPdfBytes().CopyTo(oversized, 0);
        using var bigForm = CreateUploadForm(oversized, "big.pdf", "application/pdf");
        var bigResp = await owner.Client.PostAsync("/api/auth/academic-proof", bigForm);
        Assert.Equal(HttpStatusCode.BadRequest, bigResp.StatusCode);
        var bigBody = await IntegrationTestHelpers.ReadApiResponseAsync<object>(bigResp);
        Assert.Contains("ACADEMIC_PROOF_TOO_LARGE", bigBody.Errors!);
    }

    // ------------------------------------------------------------------
    // Strong password rules & required phone number
    // ------------------------------------------------------------------

    [Theory]
    [InlineData("Short1!")]
    [InlineData("alllower1!")]
    [InlineData("ALLUPPER1!")]
    [InlineData("NoDigits!!")]
    [InlineData("NoSpecial123")]
    public async Task Register_WeakPassword_ReturnsBadRequestWithWeakPasswordCode(string weakPassword)
    {
        using var client = _factory.CreateClient();
        var resp = await client.PostAsJsonAsync("/api/auth/register", new
        {
            fullName = "Weak Pass User",
            email = $"weak_{Guid.NewGuid():N}@test.local",
            password = weakPassword,
            confirmPassword = weakPassword,
            organization = "HUCE",
            country = "Vietnam",
            acceptTerms = true
        });

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.Contains("WEAK_PASSWORD", body.Errors!);
    }

    [Fact]
    public async Task Register_StrongPassword_ReturnsOk()
    {
        using var client = _factory.CreateClient();
        var resp = await client.PostAsJsonAsync("/api/auth/register", new
        {
            fullName = "Strong Pass User",
            email = $"strong_{Guid.NewGuid():N}@test.local",
            password = "StrongPassword@123",
            confirmPassword = "StrongPassword@123",
            organization = "HUCE",
            country = "Vietnam",
            phoneNumber = "0901234567",
            acceptTerms = true
        });

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.True(body.Success);
    }

    [Fact]
    public async Task UpdateProfile_MissingPhoneNumber_ReturnsBadRequestWithValidationError()
    {
        using var user = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var resp = await user.Client.PutAsJsonAsync("/api/auth/profile", new
        {
            fullName = "Updated Name",
            organization = "HUCE",
            country = "Vietnam",
            phoneNumber = ""
        });

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        var json = await resp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(json.TryGetProperty("errors", out var errors));
        Assert.True(errors.TryGetProperty("PhoneNumber", out var phoneErrors));
        Assert.Contains(
            phoneErrors.EnumerateArray().Select(e => e.GetString()),
            msg => msg is not null && msg.Contains("Số điện thoại là bắt buộc."));
    }

    [Fact]
    public async Task UpdateProfile_ValidPhoneNumber_ReturnsOk()
    {
        using var user = await _factory.CreatePersistedUserClientAsync(new[] { RoleNames.Author });
        var resp = await user.Client.PutAsJsonAsync("/api/auth/profile", new
        {
            fullName = "Updated Name",
            organization = "HUCE",
            country = "Vietnam",
            phoneNumber = "0912345678"
        });

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(resp);
        Assert.True(body.Success);
        Assert.Equal("0912345678", body.Data.GetProperty("phoneNumber").GetString());
    }
}
