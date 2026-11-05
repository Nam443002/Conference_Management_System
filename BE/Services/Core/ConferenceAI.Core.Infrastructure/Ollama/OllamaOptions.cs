namespace ConferenceAI.Core.Infrastructure.Ollama;

public sealed class OllamaOptions
{
    public const string SectionName = "Ollama";

    public string BaseUrl { get; set; } = "http://127.0.0.1:11434";

    public string Model { get; set; } = "qwen2.5:3b";

    public int TimeoutSeconds { get; set; } = 180;

    public int MaxChunkCharacters { get; set; } = 12000;
}
