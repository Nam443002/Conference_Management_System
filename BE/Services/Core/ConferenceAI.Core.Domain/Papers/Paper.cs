using ConferenceAI.Constants.Papers;
using ConferenceAI.Core.Domain.Conferences;
using ConferenceAI.Core.Domain.Reviews;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Papers;

public class Paper : AuditedEntity
{
    private Paper()
    {
    }

    public Paper(
        Guid conferenceId,
        string code,
        string title,
        string @abstract,
        Guid submittedByUserId,
        Guid? primaryTopicId = null,
        string? keywords = null,
        Guid? documentId = null)
    {
        if (conferenceId == Guid.Empty)
            throw new ArgumentException("Id hội thảo không hợp lệ.");

        if (string.IsNullOrWhiteSpace(code))
            throw new ArgumentException("Mã bài báo không được để trống.");

        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("Tiêu đề bài báo không được để trống.");

        if (string.IsNullOrWhiteSpace(@abstract))
            throw new ArgumentException("Tóm tắt bài báo không được để trống.");

        if (submittedByUserId == Guid.Empty)
            throw new ArgumentException("Người nộp bài không hợp lệ.");

        ConferenceId = conferenceId;
        Code = code.Trim();
        Title = title.Trim();
        Abstract = @abstract.Trim();
        SubmittedByUserId = submittedByUserId;
        PrimaryTopicId = primaryTopicId;
        Keywords = keywords?.Trim();
        DocumentId = documentId;
        Status = PaperStatus.Submitted;
        CreatedBy = submittedByUserId;
        CreatedAt = DateTime.UtcNow;
    }

    public Guid ConferenceId { get; private set; }

    public Conference Conference { get; private set; } = null!;

    public string Code { get; private set; } = string.Empty;

    public string Title { get; private set; } = string.Empty;

    public string Abstract { get; private set; } = string.Empty;

    public string? Keywords { get; private set; }

    public Guid? PrimaryTopicId { get; private set; }

    public Topic? PrimaryTopic { get; private set; }

    public PaperStatus Status { get; private set; }

    public Guid SubmittedByUserId { get; private set; }

    public Guid? DocumentId { get; private set; }

    public decimal? PlagiarismRate { get; private set; }

    public string? PlagiarismStatus { get; private set; }

    public string? AiSummary { get; private set; }

    public double? AiConfidence { get; private set; }

    public ICollection<PaperAuthor> Authors { get; private set; }
        = new List<PaperAuthor>();

    public ICollection<PaperVersion> Versions { get; private set; }
        = new List<PaperVersion>();

    public ICollection<ReviewAssignment> ReviewAssignments { get; private set; }
        = new List<ReviewAssignment>();

    public ICollection<Decision> Decisions { get; private set; }
        = new List<Decision>();

    public void UpdateDetails(
        string title,
        string @abstract,
        Guid? primaryTopicId = null,
        string? keywords = null,
        Guid? updatedByUserId = null)
    {
        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("Tiêu đề bài báo không được để trống.");

        if (string.IsNullOrWhiteSpace(@abstract))
            throw new ArgumentException("Tóm tắt bài báo không được để trống.");

        Title = title.Trim();
        Abstract = @abstract.Trim();
        PrimaryTopicId = primaryTopicId;
        Keywords = keywords?.Trim();
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    public void ChangeStatus(PaperStatus newStatus, Guid? updatedByUserId = null)
    {
        Status = newStatus;
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    public void AttachDocument(Guid documentId, Guid? updatedByUserId = null)
    {
        DocumentId = documentId;
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    public void SetAiAnalysisResult(
        string? summary,
        double? confidence,
        decimal? plagiarismRate = null,
        string? plagiarismStatus = null,
        Guid? updatedByUserId = null)
    {
        AiSummary = summary?.Trim();
        AiConfidence = confidence;
        PlagiarismRate = plagiarismRate;
        PlagiarismStatus = plagiarismStatus?.Trim();
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }
}

