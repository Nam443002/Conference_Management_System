namespace ConferenceAI.Core.Infrastructure.FileStorage;

public sealed class FileStorageOptions
{
    public const string SectionName = "FileStorage";

    public string RootPath { get; set; } = "storage/uploads";

    public long MaxPdfBytes { get; set; } = 25 * 1024 * 1024;
}
