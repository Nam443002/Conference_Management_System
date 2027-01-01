using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Infrastructure;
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

    [Fact]
    public async Task AnalyzeAsync_Transient503_RetriesAndSucceeds()
    {
        var attempts = 0;
        var handler = new FakeOllamaHandler(
            rawResponseTextFactory: _ =>
            {
                attempts++;
                return """{"documentType":"paper","language":"vi","summary":"OK sau retry","topics":[],"keyPoints":[],"decisions":[],"actionItems":[],"risks":[]}""";
            },
            statusCodeFactory: attempt => attempt == 1 ? HttpStatusCode.ServiceUnavailable : HttpStatusCode.OK);
        var analyzer = new OllamaDocumentAnalyzer(
            new HttpClient(handler) { BaseAddress = new Uri("http://127.0.0.1:11434") },
            Options.Create(new OllamaOptions()),
            NullLogger<OllamaDocumentAnalyzer>.Instance);

        var result = await analyzer.AnalyzeAsync("Nội dung test retry tunnel.");

        Assert.Equal("OK sau retry", result.Summary);
        Assert.Equal(2, handler.RequestBodies.Count);
        Assert.Equal(1, attempts);
    }

    [Theory]
    [InlineData("http://127.0.0.1:11434", "http://127.0.0.1:11434/")]
    [InlineData("http://localhost:11434", "http://localhost:11434/")]
    [InlineData("http://host.docker.internal:11434", "http://host.docker.internal:11434/")]
    public void ValidateOllamaUri_LocalMode_AllowsLocalAndDockerHosts(
        string baseUrl,
        string expected)
    {
        var uri = DependencyInjection.ValidateOllamaUri(baseUrl, allowRemote: false);

        Assert.Equal(expected, uri.AbsoluteUri);
    }

    [Theory]
    [InlineData("https://example.trycloudflare.com")]
    [InlineData("http://192.168.1.10:11434")]
    public void ValidateOllamaUri_LocalMode_RejectsRemoteUrls(string baseUrl)
    {
        Assert.Throws<InvalidOperationException>(() =>
            DependencyInjection.ValidateOllamaUri(baseUrl, allowRemote: false));
    }

    [Theory]
    [InlineData("https://demo.trycloudflare.com", "https://demo.trycloudflare.com/")]
    [InlineData("https://demo.trycloudflare.com/ollama", "https://demo.trycloudflare.com/ollama/")]
    public void ValidateOllamaUri_RemoteMode_AllowsHttpsAndNormalizesTrailingSlash(
        string baseUrl,
        string expected)
    {
        var uri = DependencyInjection.ValidateOllamaUri(baseUrl, allowRemote: true);

        Assert.Equal(expected, uri.AbsoluteUri);
    }

    [Theory]
    [InlineData("http://demo.trycloudflare.com")]
    [InlineData("https://user:pass@demo.trycloudflare.com")]
    [InlineData("https://demo.trycloudflare.com?x=1")]
    [InlineData("https://127.0.0.1:11434")]
    [InlineData("https://169.254.169.254")]
    public void ValidateOllamaUri_RemoteMode_RejectsUnsafeUrls(string baseUrl)
    {
        Assert.Throws<InvalidOperationException>(() =>
            DependencyInjection.ValidateOllamaUri(baseUrl, allowRemote: true));
    }

    [Fact]
    public async Task AnalyzeAsync_RemoteMode_PreservesSubpathAndSendsAuthAndNgrokHeaders()
    {
        var handler = new FakeOllamaHandler();
        var options = new OllamaOptions
        {
            BaseUrl = "https://demo.trycloudflare.com/ollama",
            AllowRemote = true,
            ApiKey = "secret-token",
            Model = "qwen2.5:7b"
        };
        var baseAddress = DependencyInjection.ValidateOllamaUri(
            options.BaseUrl,
            options.AllowRemote);
        using var client = new HttpClient(handler);
        DependencyInjection.ConfigureOllamaHttpClient(
            client,
            baseAddress,
            options);

        var analyzer = new OllamaDocumentAnalyzer(
            client,
            Options.Create(options),
            NullLogger<OllamaDocumentAnalyzer>.Instance);

        await analyzer.AnalyzeAsync("Nội dung hội nghị.");

        var request = Assert.Single(handler.Requests);
        Assert.Equal(
            "https://demo.trycloudflare.com/ollama/api/generate",
            request.RequestUri?.AbsoluteUri);
        Assert.Equal("Bearer", request.Headers.Authorization?.Scheme);
        Assert.Equal("secret-token", request.Headers.Authorization?.Parameter);
        Assert.Equal(
            "true",
            Assert.Single(request.Headers.GetValues("ngrok-skip-browser-warning")));
    }

    [Fact]
    public void ConfigureOllamaHttpClient_LocalModeWithoutApiKey_OmitsRemoteHeaders()
    {
        var options = new OllamaOptions
        {
            BaseUrl = "http://127.0.0.1:11434",
            AllowRemote = false,
            ApiKey = null
        };
        using var client = new HttpClient();

        DependencyInjection.ConfigureOllamaHttpClient(
            client,
            new Uri("http://127.0.0.1:11434/"),
            options);

        Assert.Null(client.DefaultRequestHeaders.Authorization);
        Assert.False(client.DefaultRequestHeaders.Contains("ngrok-skip-browser-warning"));
    }

    private sealed class FakeOllamaHandler : HttpMessageHandler
    {
        private readonly Func<string, string>? _responseJsonFactory;
        private readonly Func<string, string>? _rawResponseTextFactory;
        private readonly Exception? _exceptionToThrow;
        private readonly Func<int, HttpStatusCode>? _statusCodeFactory;
        private int _attempt;

        public FakeOllamaHandler(
            Func<string, string>? responseJsonFactory = null,
            Func<string, string>? rawResponseTextFactory = null,
            Exception? exceptionToThrow = null,
            Func<int, HttpStatusCode>? statusCodeFactory = null)
        {
            _responseJsonFactory = responseJsonFactory;
            _rawResponseTextFactory = rawResponseTextFactory;
            _exceptionToThrow = exceptionToThrow;
            _statusCodeFactory = statusCodeFactory;
        }

        public List<HttpRequestMessage> Requests { get; } = [];
        public List<string> RequestBodies { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            if (_exceptionToThrow is not null)
            {
                throw _exceptionToThrow;
            }

            Requests.Add(request);
            var body = await request.Content!.ReadAsStringAsync(
                cancellationToken);
            RequestBodies.Add(body);
            var attempt = ++_attempt;

            if (_statusCodeFactory is not null)
            {
                var status = _statusCodeFactory(attempt);
                if (status != HttpStatusCode.OK)
                {
                    return new HttpResponseMessage(status)
                    {
                        Content = new StringContent("tunnel hiccup", Encoding.UTF8, "text/plain")
                    };
                }
            }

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
