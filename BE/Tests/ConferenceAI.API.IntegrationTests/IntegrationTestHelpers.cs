using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using ConferenceAI.WebAPIBase.Responses;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

namespace ConferenceAI.API.IntegrationTests;

public sealed class PostgresOnlyFactAttribute : FactAttribute
{
    public PostgresOnlyFactAttribute()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("USE_IN_MEMORY_DB"), "true", StringComparison.OrdinalIgnoreCase))
        {
            Skip = "Requires PostgreSQL (skipped when USE_IN_MEMORY_DB=true).";
        }
    }
}

public sealed class PostgresOnlyTheoryAttribute : TheoryAttribute
{
    public PostgresOnlyTheoryAttribute()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("USE_IN_MEMORY_DB"), "true", StringComparison.OrdinalIgnoreCase))
        {
            Skip = "Requires PostgreSQL (skipped when USE_IN_MEMORY_DB=true).";
        }
    }
}

internal static class IntegrationTestHelpers
{
    public static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public static async Task<ApiResponse<T>> ReadApiResponseAsync<T>(HttpResponseMessage response)
    {
        var result = await response.Content.ReadFromJsonAsync<ApiResponse<T>>(JsonOptions);
        Assert.NotNull(result);
        return result!;
    }

    public static byte[] CreateMinimalValidPdfBytes()
    {
        const string pdf =
            "%PDF-1.4\n" +
            "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n" +
            "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n" +
            "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n" +
            "xref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n" +
            "trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n190\n%%EOF\n";
        return Encoding.ASCII.GetBytes(pdf);
    }
}

internal sealed class FakeDocumentAIAnalyzer : IDocumentAIAnalyzer
{
    public Task<DocumentAnalysisResult> AnalyzeAsync(
        string documentText,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(new DocumentAnalysisResult(
            "ResearchPaper",
            "en",
            "Fake AI summary for integration test.",
            new[] { "Key point 1" },
            new[] { "AI", "Testing" },
            new[] { "Software Engineering" },
            Array.Empty<string>(),
            Array.Empty<string>()));
    }
}
