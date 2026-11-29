namespace ConferenceAI.Core.Application.AIProcessing.Models;

public sealed record PdfPageText(
    int PageNumber,
    string Text);

public sealed record PdfExtractionResult(
    int PageCount,
    int CharacterCount,
    IReadOnlyList<PdfPageText> Pages)
{
    public int ExtractedPageCount => Pages.Count;

    public bool HasSkippedEmptyPages => PageCount > Pages.Count;

    public string FullText => string.Join(
        "\n\n",
        Pages.Select(page =>
            $"[Trang {page.PageNumber}]\n{page.Text}"));
}
