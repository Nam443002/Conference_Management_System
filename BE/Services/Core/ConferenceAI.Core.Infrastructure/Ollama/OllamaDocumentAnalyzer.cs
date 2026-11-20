using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Net.Http.Json;
using System.Text.Json;

namespace ConferenceAI.Core.Infrastructure.Ollama;

public sealed class OllamaDocumentAnalyzer : IDocumentAIAnalyzer
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private static readonly object AnalysisJsonSchema = new
    {
        type = "object",
        properties = new
        {
            documentType = new { type = "string" },
            language = new { type = "string" },
            summary = new { type = "string" },
            topics = new { type = "array", items = new { type = "string" } },
            keyPoints = new { type = "array", items = new { type = "string" } },
            decisions = new { type = "array", items = new { type = "string" } },
            actionItems = new { type = "array", items = new { type = "string" } },
            risks = new { type = "array", items = new { type = "string" } }
        },
        required = new[]
        {
            "documentType",
            "language",
            "summary",
            "topics",
            "keyPoints",
            "decisions",
            "actionItems",
            "risks"
        }
    };

    private readonly HttpClient _httpClient;
    private readonly OllamaOptions _options;
    private readonly ILogger<OllamaDocumentAnalyzer> _logger;

    public OllamaDocumentAnalyzer(
        HttpClient httpClient,
        IOptions<OllamaOptions> options,
        ILogger<OllamaDocumentAnalyzer> logger)
    {
        _httpClient = httpClient;
        _options = options.Value;
        _logger = logger;
    }

    public async Task<DocumentAnalysisResult> AnalyzeAsync(
        string documentText,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(documentText))
        {
            throw new UserFriendlyException(
                "Tài liệu không có nội dung để AI phân tích.",
                "AI_INPUT_EMPTY",
                422);
        }

        var chunks = SplitText(
            documentText,
            _options.MaxChunkCharacters,
            _options.ChunkOverlapCharacters);

        if (chunks.Count > _options.MaxChunks)
        {
            throw new UserFriendlyException(
                $"Tài liệu quá dài ({chunks.Count} phần, tối đa {_options.MaxChunks} phần). Vui lòng rút gọn trước khi phân tích.",
                "AI_DOCUMENT_TOO_LONG",
                422);
        }

        _logger.LogInformation(
            "Starting local AI analysis with {ChunkCount} chunks using model {Model} (num_ctx={NumCtx}).",
            chunks.Count,
            _options.Model,
            _options.NumCtx);

        var partialResults = new List<DocumentAnalysisResult>();
        for (var index = 0; index < chunks.Count; index++)
        {
            partialResults.Add(await GenerateAsync(
                BuildChunkPrompt(
                    chunks[index],
                    index + 1,
                    chunks.Count),
                cancellationToken));
        }

        if (partialResults.Count == 1)
        {
            return partialResults[0];
        }

        var aggregateInput = JsonSerializer.Serialize(
            partialResults,
            JsonOptions);

        return await GenerateAsync(
            BuildAggregatePrompt(aggregateInput),
            cancellationToken);
    }

    private async Task<DocumentAnalysisResult> GenerateAsync(
        string prompt,
        CancellationToken cancellationToken)
    {
        try
        {
            using var response = await _httpClient.PostAsJsonAsync(
                "/api/generate",
                new
                {
                    model = _options.Model,
                    prompt,
                    stream = false,
                    format = AnalysisJsonSchema,
                    options = new
                    {
                        temperature = 0,
                        num_ctx = _options.NumCtx
                    }
                },
                cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                var error = await response.Content.ReadAsStringAsync(
                    cancellationToken);
                throw new UserFriendlyException(
                    $"Ollama trả lỗi {(int)response.StatusCode}: {Limit(error, 300)}",
                    "OLLAMA_REQUEST_FAILED",
                    503);
            }

            var envelope = await response.Content.ReadFromJsonAsync<OllamaResponse>(
                JsonOptions,
                cancellationToken);

            if (string.IsNullOrWhiteSpace(envelope?.Response))
            {
                throw new UserFriendlyException(
                    "Ollama trả về nội dung rỗng.",
                    "OLLAMA_EMPTY_RESPONSE",
                    502);
            }

            var json = ExtractJsonObject(envelope.Response);
            var result = JsonSerializer.Deserialize<DocumentAnalysisResult>(
                json,
                JsonOptions);

            return Normalize(result);
        }
        catch (UserFriendlyException)
        {
            throw;
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (HttpRequestException exception)
        {
            throw new UserFriendlyException(
                $"Không kết nối được Ollama local: {exception.Message}",
                "OLLAMA_UNAVAILABLE",
                503);
        }
        catch (JsonException exception)
        {
            throw new UserFriendlyException(
                $"Ollama trả JSON không đúng schema: {exception.Message}",
                "OLLAMA_INVALID_JSON",
                502);
        }
    }

    private static DocumentAnalysisResult Normalize(
        DocumentAnalysisResult? result)
    {
        if (result is null ||
            string.IsNullOrWhiteSpace(result.Summary))
        {
            throw new UserFriendlyException(
                "Ollama trả kết quả thiếu nội dung tổng hợp.",
                "OLLAMA_SCHEMA_INVALID",
                502);
        }

        return result with
        {
            DocumentType = result.DocumentType ?? "unknown",
            Language = result.Language ?? "unknown",
            Topics = result.Topics ?? [],
            KeyPoints = result.KeyPoints ?? [],
            Decisions = result.Decisions ?? [],
            ActionItems = result.ActionItems ?? [],
            Risks = result.Risks ?? []
        };
    }

    private static List<string> SplitText(
        string text,
        int maxCharacters,
        int overlapCharacters)
    {
        maxCharacters = Math.Max(2000, maxCharacters);
        overlapCharacters = Math.Clamp(overlapCharacters, 0, maxCharacters / 3);

        var chunks = new List<string>();
        var start = 0;

        while (start < text.Length)
        {
            var length = Math.Min(
                maxCharacters,
                text.Length - start);
            var end = start + length;

            if (end < text.Length)
            {
                var boundary = text.LastIndexOf(
                    '\n',
                    end - 1,
                    length);
                if (boundary > start + maxCharacters / 2)
                {
                    end = boundary + 1;
                }
            }

            var chunk = text[start..end].Trim();
            if (chunk.Length > 0)
            {
                chunks.Add(chunk);
            }

            if (end >= text.Length)
            {
                break;
            }

            // Lùi lại một đoạn overlap nhưng luôn đảm bảo start tiến về phía trước.
            start = Math.Max(start + 1, end - overlapCharacters);
        }

        return chunks;
    }

    private static string BuildChunkPrompt(
        string text,
        int chunkNumber,
        int chunkCount) =>
        $$"""
        Bạn là trợ lý phân tích tài liệu hội nghị. Chỉ sử dụng nội dung được cung cấp,
        không bịa dữ kiện. Đây là phần {{chunkNumber}}/{{chunkCount}} của tài liệu.

        Trả về duy nhất một JSON object theo schema:
        {
          "documentType": "string",
          "language": "string",
          "summary": "string",
          "topics": ["string"],
          "keyPoints": ["string"],
          "decisions": ["string"],
          "actionItems": ["string"],
          "risks": ["string"]
        }

        NỘI DUNG:
        {{text}}
        """;

    private static string BuildAggregatePrompt(
        string partialResults) =>
        $$"""
        Hợp nhất các kết quả phân tích từng phần dưới đây thành một kết quả duy nhất.
        Loại bỏ trùng lặp, không bổ sung dữ kiện mới và giữ các quyết định, công việc,
        rủi ro quan trọng từ mọi phần của tài liệu.

        Trả về duy nhất một JSON object theo schema:
        {
          "documentType": "string",
          "language": "string",
          "summary": "string",
          "topics": ["string"],
          "keyPoints": ["string"],
          "decisions": ["string"],
          "actionItems": ["string"],
          "risks": ["string"]
        }

        KẾT QUẢ TỪNG PHẦN:
        {{partialResults}}
        """;

    private static string ExtractJsonObject(string value)
    {
        var start = value.IndexOf('{');
        var end = value.LastIndexOf('}');
        if (start < 0 || end <= start)
        {
            throw new JsonException(
                "Không tìm thấy JSON object trong phản hồi.");
        }

        return value[start..(end + 1)];
    }

    private static string Limit(
        string value,
        int length) =>
        value.Length <= length
            ? value
            : value[..length];

    private sealed record OllamaResponse(string Response);
}
