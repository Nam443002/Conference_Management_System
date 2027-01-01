namespace ConferenceAI.Core.Infrastructure.PdfProcessing;

public sealed class PdfOcrOptions
{
    public const string SectionName = "PdfOcr";

    public bool Enabled { get; set; } = true;

    public string Languages { get; set; } = "vie+eng";

    public int Dpi { get; set; } = 150;

    public int MaxPages { get; set; } = 30;

    public int TimeoutSeconds { get; set; } = 120;

    public string PdfToPpmPath { get; set; } = "pdftoppm";

    public string TesseractPath { get; set; } = "tesseract";
}
