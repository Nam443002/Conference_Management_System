using ConferenceAI.Core.Application.AIProcessing.Models;

namespace ConferenceAI.Core.Application.AIProcessing.Interfaces;

public interface IDocumentAIAnalyzer
{
    Task<DocumentAnalysisResult> AnalyzeAsync(
        string documentText,
        CancellationToken cancellationToken = default);
}
