using ConferenceAI.Constants.Authorization;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

public class DocumentsIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public DocumentsIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static MultipartFormDataContent CreateFileContent(byte[] bytes, string fileName, string contentType)
    {
        var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(bytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        form.Add(fileContent, "file", fileName);
        return form;
    }

    [Fact]
    public async Task UploadDocument_WrongExtension_ReturnsBadRequest()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author }, email: "doc_ext@huce.edu.vn");
        using var form = CreateFileContent(Encoding.UTF8.GetBytes("hello"), "notes.txt", "text/plain");

        var resp = await client.PostAsync("/api/documents", form);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.False(body.Success);
    }

    [Fact]
    public async Task UploadDocument_FakePdfMagicBytes_ReturnsBadRequest()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author }, email: "doc_magic@huce.edu.vn");
        using var form = CreateFileContent(Encoding.UTF8.GetBytes("NOT_A_REAL_PDF_FILE"), "fake.pdf", "application/pdf");

        var resp = await client.PostAsync("/api/documents", form);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.False(body.Success);
    }

    [Fact]
    public async Task UploadDocument_ExceedsMaxSize_ReturnsBadRequest()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author }, email: "doc_big@huce.edu.vn");
        // MaxPdfBytes default is 26,214,400 (25MB); create 26MB starting with %PDF-
        var bigBytes = new byte[26 * 1024 * 1024];
        Encoding.ASCII.GetBytes("%PDF-1.4\n").CopyTo(bigBytes, 0);

        using var form = CreateFileContent(bigBytes, "huge.pdf", "application/pdf");
        var resp = await client.PostAsync("/api/documents", form);

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task UploadDocument_ValidPdf_ReturnsCreatedAndCanDownloadAndDelete()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author }, email: "doc_valid@huce.edu.vn");
        using var form = CreateFileContent(IntegrationTestHelpers.CreateMinimalValidPdfBytes(), "paper.pdf", "application/pdf");

        var uploadResp = await client.PostAsync("/api/documents", form);
        Assert.True(
            uploadResp.StatusCode == HttpStatusCode.Created || uploadResp.StatusCode == HttpStatusCode.OK,
            $"Expected 201 or 200, got {uploadResp.StatusCode}");

        var uploadBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(uploadResp);
        Assert.True(uploadBody.Success);
        var docId = uploadBody.Data.GetProperty("id").GetString();
        Assert.False(string.IsNullOrWhiteSpace(docId));

        var getResp = await client.GetAsync($"/api/documents/{Uri.EscapeDataString(docId!)}");
        Assert.Equal(HttpStatusCode.OK, getResp.StatusCode);

        var delResp = await client.DeleteAsync($"/api/documents/{Uri.EscapeDataString(docId!)}");
        Assert.True(
            delResp.StatusCode == HttpStatusCode.OK || delResp.StatusCode == HttpStatusCode.NoContent,
            $"Expected 200 or 204, got {delResp.StatusCode}");
    }

    [Fact]
    public async Task Document_Idor_UserACannotDownloadOrDeleteUserBDocument()
    {
        using var userAClient = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author }, "User A", "userA_idor@huce.edu.vn");
        using var userBClient = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author }, "User B", "userB_idor@huce.edu.vn");

        using var form = CreateFileContent(IntegrationTestHelpers.CreateMinimalValidPdfBytes(), "secret.pdf", "application/pdf");
        var uploadResp = await userBClient.PostAsync("/api/documents", form);
        Assert.True(uploadResp.StatusCode == HttpStatusCode.Created || uploadResp.StatusCode == HttpStatusCode.OK);

        var uploadBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(uploadResp);
        var docId = uploadBody.Data.GetProperty("id").GetString()!;

        var getAsOwnerBefore = await userBClient.GetAsync($"/api/documents/{Uri.EscapeDataString(docId)}");
        Assert.Equal(HttpStatusCode.OK, getAsOwnerBefore.StatusCode);

        var getAsA = await userAClient.GetAsync($"/api/documents/{Uri.EscapeDataString(docId)}");
        Assert.Equal(HttpStatusCode.Forbidden, getAsA.StatusCode);

        var delAsA = await userAClient.DeleteAsync($"/api/documents/{Uri.EscapeDataString(docId)}");
        Assert.Equal(HttpStatusCode.Forbidden, delAsA.StatusCode);

        var getAsOwnerAfter = await userBClient.GetAsync($"/api/documents/{Uri.EscapeDataString(docId)}");
        Assert.Equal(HttpStatusCode.OK, getAsOwnerAfter.StatusCode);
    }

    [Fact]
    public async Task UploadDocument_Exact20MbPdf_ReturnsCreated()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author }, email: "doc_20mb@huce.edu.vn");
        var bytes = new byte[20 * 1024 * 1024];
        Encoding.ASCII.GetBytes("%PDF-1.4\n").CopyTo(bytes, 0);

        using var form = CreateFileContent(bytes, "exact20mb.pdf", "application/pdf");
        var resp = await client.PostAsync("/api/documents", form);

        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
    }

    [Fact]
    public async Task UploadDocument_20MbPlus1Byte_Within25MbLimit_ReturnsCreated()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author }, email: "doc_20mb1b@huce.edu.vn");
        var bytes = new byte[20 * 1024 * 1024 + 1];
        Encoding.ASCII.GetBytes("%PDF-1.4\n").CopyTo(bytes, 0);

        using var form = CreateFileContent(bytes, "20mb_plus_1.pdf", "application/pdf");
        var resp = await client.PostAsync("/api/documents", form);

        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
    }

    [Fact]
    public async Task UploadDocument_MaxPdfBytesPlus1Byte_ReturnsBadRequest()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author }, email: "doc_max1b@huce.edu.vn");
        var bytes = new byte[26214400 + 1];
        Encoding.ASCII.GetBytes("%PDF-1.4\n").CopyTo(bytes, 0);

        using var form = CreateFileContent(bytes, "max_plus_1.pdf", "application/pdf");
        var resp = await client.PostAsync("/api/documents", form);

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task UploadDocument_PdfMagicBytesWithGarbageBody_ReturnsCreated()
    {
        using var client = _factory.CreateAuthenticatedClient(new[] { RoleNames.Author }, email: "doc_garbage@huce.edu.vn");
        var bytes = Encoding.ASCII.GetBytes("%PDF-1.4\nGARBAGE_CORRUPTED_CONTENT_WITHOUT_EOF");

        using var form = CreateFileContent(bytes, "garbage.pdf", "application/pdf");
        var resp = await client.PostAsync("/api/documents", form);

        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
    }
}

