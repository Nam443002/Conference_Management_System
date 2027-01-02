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
            "Starting AI analysis with {ChunkCount} chunks using model {Model} (num_ctx={NumCtx}, remote={AllowRemote}).",
            chunks.Count,
            _options.Model,
            _options.NumCtx,
            _options.AllowRemote);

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

        return await AggregateResultsAsync(
            partialResults,
            cancellationToken);
    }

    private async Task<DocumentAnalysisResult> AggregateResultsAsync(
        IReadOnlyList<DocumentAnalysisResult> partialResults,
        CancellationToken cancellationToken)
    {
        var current = partialResults;
        var maxAggregateCharacters = Math.Max(2000, _options.MaxChunkCharacters);

        while (current.Count > 1)
        {
            var batches = PartitionResults(current, maxAggregateCharacters);
            var nextRound = new List<DocumentAnalysisResult>(batches.Count);

            foreach (var batch in batches)
            {
                if (batch.Count == 1)
                {
                    nextRound.Add(batch[0]);
                    continue;
                }

                var aggregateInput = SerializeAggregateBatch(
                    batch,
                    maxAggregateCharacters);

                nextRound.Add(await GenerateAsync(
                    BuildAggregatePrompt(aggregateInput),
                    cancellationToken));
            }

            current = nextRound;
        }

        return current[0];
    }

    private static List<List<DocumentAnalysisResult>> PartitionResults(
        IReadOnlyList<DocumentAnalysisResult> items,
        int maxCharacters)
    {
        var batches = new List<List<DocumentAnalysisResult>>();
        var currentBatch = new List<DocumentAnalysisResult>();

        foreach (var item in items)
        {
            if (currentBatch.Count == 0)
            {
                currentBatch.Add(item);
                continue;
            }

            currentBatch.Add(item);

            // Luôn ghép tối thiểu 2 phần tử khi có thể để bảo đảm kích thước giảm dần qua từng vòng.
            if (currentBatch.Count == 2)
            {
                var pairLength = JsonSerializer.Serialize(currentBatch, JsonOptions).Length;
                if (pairLength >= maxCharacters)
                {
                    batches.Add(currentBatch);
                    currentBatch = [];
                }

                continue;
            }

            var candidateLength = JsonSerializer.Serialize(currentBatch, JsonOptions).Length;
            if (candidateLength > maxCharacters)
            {
                currentBatch.RemoveAt(currentBatch.Count - 1);
                batches.Add(currentBatch);
                currentBatch = [item];
            }
        }

        if (currentBatch.Count > 0)
        {
            batches.Add(currentBatch);
        }

        return batches;
    }

    private static string SerializeAggregateBatch(
        IReadOnlyList<DocumentAnalysisResult> batch,
        int maxCharacters)
    {
        var serialized = JsonSerializer.Serialize(batch, JsonOptions);
        if (serialized.Length <= maxCharacters)
        {
            return serialized;
        }

        var perItemBudget = Math.Max(250, (maxCharacters - 128) / batch.Count);
        var summaryMaxLength = Math.Max(120, perItemBudget / 2);
        var maxListItems = Math.Max(2, perItemBudget / 120);

        var compacted = batch
            .Select(item => item with
            {
                Summary = Limit(item.Summary, summaryMaxLength),
                Topics = item.Topics.Take(maxListItems).ToArray(),
                KeyPoints = item.KeyPoints.Take(maxListItems).ToArray(),
                Decisions = item.Decisions.Take(maxListItems).ToArray(),
                ActionItems = item.ActionItems.Take(maxListItems).ToArray(),
                Risks = item.Risks.Take(maxListItems).ToArray()
            })
            .ToArray();

        return JsonSerializer.Serialize(compacted, JsonOptions);
    }

    private async Task<DocumentAnalysisResult> GenerateAsync(
        string prompt,
        CancellationToken cancellationToken)
    {
        const int maxAttempts = 3;

        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            try
            {
                using var response = await _httpClient.PostAsJsonAsync(
                    "api/generate",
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
                    if (attempt < maxAttempts && IsTransientStatusCode(response.StatusCode))
                    {
                        _logger.LogWarning(
                            "Ollama returned transient HTTP {StatusCode} (attempt {Attempt}/{MaxAttempts}); retrying.",
                            (int)response.StatusCode,
                            attempt,
                            maxAttempts);
                        await Task.Delay(TimeSpan.FromMilliseconds(200 * attempt), cancellationToken);
                        continue;
                    }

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
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (OperationCanceledException)
            {
                throw new UserFriendlyException(
                    "Quá thời gian chờ phản hồi từ Ollama.",
                    "OLLAMA_TIMEOUT",
                    504);
            }
            catch (HttpRequestException exception)
            {
                if (attempt < maxAttempts)
                {
                    _logger.LogWarning(
                        exception,
                        "Transient connection error calling Ollama (attempt {Attempt}/{MaxAttempts}); retrying.",
                        attempt,
                        maxAttempts);
                    await Task.Delay(TimeSpan.FromMilliseconds(200 * attempt), cancellationToken);
                    continue;
                }

                throw new UserFriendlyException(
                    $"Không kết nối được Ollama: {exception.Message}",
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

        throw new UserFriendlyException(
            "Không kết nối được Ollama.",
            "OLLAMA_UNAVAILABLE",
            503);
    }

    private static bool IsTransientStatusCode(System.Net.HttpStatusCode statusCode) =>
        statusCode is System.Net.HttpStatusCode.RequestTimeout
            or System.Net.HttpStatusCode.TooManyRequests
            or System.Net.HttpStatusCode.BadGateway
            or System.Net.HttpStatusCode.ServiceUnavailable
            or System.Net.HttpStatusCode.GatewayTimeout;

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

        return new DocumentAnalysisResult(
            NormalizeLabel(result.DocumentType, "unknown"),
            NormalizeLabel(result.Language, "unknown"),
            result.Summary.Trim(),
            NormalizeItems(result.Topics),
            NormalizeItems(result.KeyPoints),
            NormalizeItems(result.Decisions),
            NormalizeItems(result.ActionItems),
            NormalizeItems(result.Risks));
    }

    private static string NormalizeLabel(
        string? value,
        string fallback) =>
        string.IsNullOrWhiteSpace(value)
            ? fallback
            : value.Trim();

    private static IReadOnlyList<string> NormalizeItems(
        IReadOnlyList<string>? items)
    {
        if (items is null || items.Count == 0)
        {
            return [];
        }

        return items
            .Where(item => !string.IsNullOrWhiteSpace(item))
            .Select(item => item.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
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
                var minBoundary = start + maxCharacters / 2;
                var newlineBoundary = text.LastIndexOf(
                    '\n',
                    end - 1,
                    length);
                if (newlineBoundary > minBoundary)
                {
                    end = newlineBoundary + 1;
                }
                else
                {
                    var whitespaceBoundary = FindLastWhitespace(
                        text,
                        minBoundary,
                        end);
                    if (whitespaceBoundary > minBoundary)
                    {
                        end = whitespaceBoundary + 1;
                    }
                }

                if (end > start &&
                    end < text.Length &&
                    char.IsLowSurrogate(text[end]) &&
                    char.IsHighSurrogate(text[end - 1]))
                {
                    end--;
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

            // Lùi lại một đoạn overlap nhưng luôn đảm bảo start tiến về phía trước và không cắt surrogate pair.
            var nextStart = Math.Max(start + 1, end - overlapCharacters);
            if (nextStart > start &&
                nextStart < text.Length &&
                char.IsLowSurrogate(text[nextStart]) &&
                char.IsHighSurrogate(text[nextStart - 1]))
            {
                nextStart++;
            }

            start = nextStart;
        }

        return chunks;
    }

    private static int FindLastWhitespace(
        string text,
        int minExclusive,
        int endExclusive)
    {
        for (var i = endExclusive - 1; i > minExclusive; i--)
        {
            if (char.IsWhiteSpace(text[i]))
            {
                return i;
            }
        }

        return -1;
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
        if (start < 0)
        {
            throw new JsonException(
                "Không tìm thấy JSON object trong phản hồi.");
        }

        var depth = 0;
        var inString = false;
        var isEscaped = false;

        for (var i = start; i < value.Length; i++)
        {
            var current = value[i];

            if (isEscaped)
            {
                isEscaped = false;
                continue;
            }

            if (current == '\\' && inString)
            {
                isEscaped = true;
                continue;
            }

            if (current == '"')
            {
                inString = !inString;
                continue;
            }

            if (inString)
            {
                continue;
            }

            if (current == '{')
            {
                depth++;
            }
            else if (current == '}')
            {
                depth--;
                if (depth == 0)
                {
                    return value[start..(i + 1)];
                }
            }
        }

        throw new JsonException(
            "JSON object trong phản hồi không cân bằng dấu ngoặc.");
    }

    private static string Limit(
        string value,
        int length) =>
        value.Length <= length
            ? value
            : value[..length];

    private sealed record OllamaResponse(string Response);
}
