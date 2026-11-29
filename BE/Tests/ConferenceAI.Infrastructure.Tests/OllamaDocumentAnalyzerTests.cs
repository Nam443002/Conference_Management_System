using ConferenceAI.ApplicationBase.Exceptions;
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

    [Fact]
    public async Task AnalyzeAsync_ManyChunksWithLargePartialResults_AggregatesHierarchically()
    {
        var largeSummary = new string('s', 700);
        var handler = new FakeOllamaHandler(
            responseJsonFactory: _ => JsonSerializer.Serialize(new
            {
                documentType = "paper",
                language = "vi",
                summary = largeSummary,
                topics = new[] { "AI" },
                keyPoints = new[] { "Điểm chính" },
                decisions = Array.Empty<string>(),
                actionItems = Array.Empty<string>(),
                risks = Array.Empty<string>()
            }));

        var analyzer = new OllamaDocumentAnalyzer(
            new HttpClient(handler)
            {
                BaseAddress = new Uri("http://127.0.0.1:11434")
            },
            Options.Create(new OllamaOptions
            {
                MaxChunkCharacters = 2000,
                ChunkOverlapCharacters = 0,
                MaxChunks = 15
            }),
            NullLogger<OllamaDocumentAnalyzer>.Instance);

        var result = await analyzer.AnalyzeAsync(
            new string('a', 10_500));

        Assert.Equal("paper", result.DocumentType);
        // 6 chunks + ít nhất 2 vòng aggregate phân tầng (không nhồi hết vào 1 prompt).
        Assert.True(handler.RequestBodies.Count >= 8);
    }

    [Fact]
    public async Task AnalyzeAsync_TrailingBracesAndWhitespace_ExtractsAndNormalizesCleanly()
    {
        const string noisyResponse = """
            Đây là kết quả phân tích:
            {"documentType":"  paper  ","language":" ","summary":"  Tóm tắt bài báo  ","topics":["AI","ai"," NLP "],"keyPoints":["","Ý 1"],"decisions":[],"actionItems":[],"risks":[]}
            Ghi chú thêm {không phải json}
            """;

        var handler = new FakeOllamaHandler(
            rawResponseTextFactory: _ => noisyResponse);

        var analyzer = new OllamaDocumentAnalyzer(
            new HttpClient(handler)
            {
                BaseAddress = new Uri("http://127.0.0.1:11434")
            },
            Options.Create(new OllamaOptions()),
            NullLogger<OllamaDocumentAnalyzer>.Instance);

        var result = await analyzer.AnalyzeAsync("Nội dung bài báo khoa học.");

        Assert.Equal("paper", result.DocumentType);
        Assert.Equal("unknown", result.Language);
        Assert.Equal("Tóm tắt bài báo", result.Summary);
        Assert.Equal(["AI", "NLP"], result.Topics);
        Assert.Equal(["Ý 1"], result.KeyPoints);
    }

    [Fact]
    public async Task AnalyzeAsync_LongParagraphWithoutNewlines_SplitsAtWhitespace()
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

        var repeatedWords = string.Concat(
            Enumerable.Repeat("abcdef ", 400));

        await analyzer.AnalyzeAsync(repeatedWords);

        Assert.Equal(3, handler.RequestBodies.Count);

        using var firstRequest = JsonDocument.Parse(handler.RequestBodies[0]);
        var firstPrompt = firstRequest.RootElement
            .GetProperty("prompt")
            .GetString()!;

        Assert.EndsWith("abcdef", firstPrompt.TrimEnd());
    }

    [Fact]
    public async Task AnalyzeAsync_HttpTimeout_ThrowsOllamaTimeoutUserFriendlyException()
    {
        var handler = new FakeOllamaHandler(
            exceptionToThrow: new TaskCanceledException("HttpClient timeout"));
        var analyzer = new OllamaDocumentAnalyzer(
            new HttpClient(handler)
            {
                BaseAddress = new Uri("http://127.0.0.1:11434")
            },
            Options.Create(new OllamaOptions()),
            NullLogger<OllamaDocumentAnalyzer>.Instance);

        var exception = await Assert.ThrowsAsync<UserFriendlyException>(
            () => analyzer.AnalyzeAsync("Nội dung kiểm thử timeout."));

        Assert.Equal("OLLAMA_TIMEOUT", exception.ErrorCode);
        Assert.Equal(504, exception.StatusCode);
    }

    private sealed class FakeOllamaHandler : HttpMessageHandler
    {
        private readonly Func<string, string>? _responseJsonFactory;
        private readonly Func<string, string>? _rawResponseTextFactory;
        private readonly Exception? _exceptionToThrow;

        public FakeOllamaHandler(
            Func<string, string>? responseJsonFactory = null,
            Func<string, string>? rawResponseTextFactory = null,
            Exception? exceptionToThrow = null)
        {
            _responseJsonFactory = responseJsonFactory;
            _rawResponseTextFactory = rawResponseTextFactory;
            _exceptionToThrow = exceptionToThrow;
        }

        public List<string> RequestBodies { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            if (_exceptionToThrow is not null)
            {
                throw _exceptionToThrow;
            }

            var body = await request.Content!.ReadAsStringAsync(
                cancellationToken);
            RequestBodies.Add(body);

            const string defaultAnalysis = """
                {"documentType":"minutes","language":"vi","summary":"Tóm tắt","topics":["AI"],"keyPoints":["Điểm chính"],"decisions":["Phê duyệt"],"actionItems":["Triển khai"],"risks":[]}
                """;

            var responseText = _rawResponseTextFactory is not null
                ? _rawResponseTextFactory(body)
                : _responseJsonFactory is not null
                    ? _responseJsonFactory(body)
                    : defaultAnalysis;

            var envelope = JsonSerializer.Serialize(new
            {
                response = responseText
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
