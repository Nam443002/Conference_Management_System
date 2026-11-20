using ConferenceAI.Core.Infrastructure.Ollama;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using System.Net;
using System.Text;
using System.Text.Json;
namespace ConferenceAI.Infrastructure.Tests;

public sealed class OllamaDocumentAnalyzerTests
{
    [Fact]
    public async Task AnalyzeAsync_UsesJsonModeWithoutExternalRequest()
    {
        var handler = new FakeOllamaHandler();
        var client = new HttpClient(handler)
        {
            BaseAddress = new Uri("http://127.0.0.1:11434")
        };
        var analyzer = new OllamaDocumentAnalyzer(
            client,
            Options.Create(new OllamaOptions
            {
                Model = "local-test",
                MaxChunkCharacters = 12000
            }),
            NullLogger<OllamaDocumentAnalyzer>.Instance);

        var result = await analyzer.AnalyzeAsync(
            "Nội dung quyết định hội nghị.");

        Assert.Equal("minutes", result.DocumentType);
        Assert.Contains("Phê duyệt", result.Decisions);
        Assert.Single(handler.RequestBodies);
        Assert.Contains(
            "\"num_ctx\":8192",
            handler.RequestBodies[0]);
        Assert.Contains(
            "\"documentType\"",
            handler.RequestBodies[0]);
        Assert.Contains(
            "\"model\":\"local-test\"",
            handler.RequestBodies[0]);
    }

    [Fact]
    public async Task AnalyzeAsync_LongDocumentAnalyzesEveryChunkThenAggregates()
    {
        var handler = new FakeOllamaHandler();
        var analyzer = new OllamaDocumentAnalyzer(
            new HttpClient(handler)
            {
                BaseAddress = new Uri("http://127.0.0.1:11434")
            },
            Options.Create(new OllamaOptions
            {
                MaxChunkCharacters = 2000,
                ChunkOverlapCharacters = 0
            }),
            NullLogger<OllamaDocumentAnalyzer>.Instance);

        await analyzer.AnalyzeAsync(
            new string('x', 4500));

        Assert.Equal(4, handler.RequestBodies.Count);
        using var request = JsonDocument.Parse(
            handler.RequestBodies[^1]);

        Assert.Contains(
            "Hợp nhất các kết quả",
            request.RootElement
                .GetProperty("prompt")
                .GetString());
    }

    private sealed class FakeOllamaHandler : HttpMessageHandler
    {
        public List<string> RequestBodies { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            RequestBodies.Add(await request.Content!.ReadAsStringAsync(
                cancellationToken));

            const string analysis = """
                {"documentType":"minutes","language":"vi","summary":"Tóm tắt","topics":["AI"],"keyPoints":["Điểm chính"],"decisions":["Phê duyệt"],"actionItems":["Triển khai"],"risks":[]}
                """;
            var envelope = System.Text.Json.JsonSerializer.Serialize(new
            {
                response = analysis
            });

            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(
                    envelope,
                    Encoding.UTF8,
                    "application/json")
            };
        }
    }
}
