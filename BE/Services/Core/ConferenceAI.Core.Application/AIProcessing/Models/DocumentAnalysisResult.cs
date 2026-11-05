namespace ConferenceAI.Core.Application.AIProcessing.Models;

public sealed record DocumentAnalysisResult(
    string DocumentType,
    string Language,
    string Summary,
    IReadOnlyList<string> Topics,
    IReadOnlyList<string> KeyPoints,
    IReadOnlyList<string> Decisions,
    IReadOnlyList<string> ActionItems,
    IReadOnlyList<string> Risks);
