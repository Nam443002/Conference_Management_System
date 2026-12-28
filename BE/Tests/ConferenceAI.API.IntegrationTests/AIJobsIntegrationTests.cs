using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

public class AIJobsIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public AIJobsIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private sealed class FakeOllamaFactory : CustomWebApplicationFactory
    {
        protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDocumentAIAnalyzer>();
                services.AddSingleton<IDocumentAIAnalyzer, FakeDocumentAIAnalyzer>();
            });
        }
    }

    private static FakeOllamaFactory CreateFactoryWithFakeOllama()
    {
        return new FakeOllamaFactory();
    }

    [Fact]
    public async Task CreateAIJob_EmptyDocumentId_ReturnsBadRequest()
    {
        using var fakeFactory = CreateFactoryWithFakeOllama();
        using var client = fakeFactory.CreateAuthenticatedClient(new[] { RoleNames.Author }, email: "ai_empty@huce.edu.vn");

        var resp = await client.PostAsJsonAsync("/api/ai/jobs", new { documentId = "" });
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);

        var body = await IntegrationTestHelpers.ReadApiResponseAsync<object>(resp);
        Assert.False(body.Success);
    }

    [Fact]
    public async Task CreateAIJob_And_GetById_WithFakeOllama_ReturnsAcceptedAndOk()
    {
        using var fakeFactory = CreateFactoryWithFakeOllama();
        using var client = fakeFactory.CreateAuthenticatedClient(new[] { RoleNames.Author }, email: "ai_owner@huce.edu.vn");

        using var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(IntegrationTestHelpers.CreateMinimalValidPdfBytes());
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(fileContent, "file", "ai_test.pdf");

        var uploadResp = await client.PostAsync("/api/documents", form);
        Assert.True(uploadResp.StatusCode == HttpStatusCode.Created || uploadResp.StatusCode == HttpStatusCode.OK);
        var uploadBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(uploadResp);
        var docId = uploadBody.Data.GetProperty("id").GetString()!;

        var createJobResp = await client.PostAsJsonAsync("/api/ai/jobs", new { documentId = docId });
        Assert.Equal(HttpStatusCode.Accepted, createJobResp.StatusCode);

        var jobBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(createJobResp);
        Assert.True(jobBody.Success);
        var jobId = jobBody.Data.GetProperty("id").GetGuid();

        var getJobResp = await client.GetAsync($"/api/ai/jobs/{jobId}");
        Assert.Equal(HttpStatusCode.OK, getJobResp.StatusCode);
        var getJobBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(getJobResp);
        Assert.True(getJobBody.Success);
        Assert.Equal(jobId, getJobBody.Data.GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task GetAIJob_OtherUsersJob_ReturnsForbiddenOrNotFound()
    {
        using var fakeFactory = CreateFactoryWithFakeOllama();
        using var ownerClient = fakeFactory.CreateAuthenticatedClient(new[] { RoleNames.Author }, "Owner", "ai_owner2@huce.edu.vn");
        using var otherClient = fakeFactory.CreateAuthenticatedClient(new[] { RoleNames.Author }, "Other", "ai_other@huce.edu.vn");

        using var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(IntegrationTestHelpers.CreateMinimalValidPdfBytes());
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(fileContent, "file", "ai_secret.pdf");

        var uploadResp = await ownerClient.PostAsync("/api/documents", form);
        Assert.True(uploadResp.StatusCode == HttpStatusCode.Created || uploadResp.StatusCode == HttpStatusCode.OK);
        var uploadBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(uploadResp);
        var docId = uploadBody.Data.GetProperty("id").GetString()!;

        var createJobResp = await ownerClient.PostAsJsonAsync("/api/ai/jobs", new { documentId = docId });
        Assert.Equal(HttpStatusCode.Accepted, createJobResp.StatusCode);
        var jobBody = await IntegrationTestHelpers.ReadApiResponseAsync<JsonElement>(createJobResp);
        var jobId = jobBody.Data.GetProperty("id").GetGuid();

        var getAsOwnerBefore = await ownerClient.GetAsync($"/api/ai/jobs/{jobId}");
        Assert.Equal(HttpStatusCode.OK, getAsOwnerBefore.StatusCode);

        var getAsOther = await otherClient.GetAsync($"/api/ai/jobs/{jobId}");
        Assert.Equal(HttpStatusCode.NotFound, getAsOther.StatusCode);

        var getAsOwnerAfter = await ownerClient.GetAsync($"/api/ai/jobs/{jobId}");
        Assert.Equal(HttpStatusCode.OK, getAsOwnerAfter.StatusCode);
    }
}

