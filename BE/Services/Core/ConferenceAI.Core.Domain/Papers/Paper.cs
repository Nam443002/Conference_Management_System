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
        Guid? documentId = null,
        PaperStatus initialStatus = PaperStatus.Submitted)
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

        if (initialStatus is not (PaperStatus.Draft or PaperStatus.Submitted))
            throw new ArgumentException("Trạng thái khởi tạo bài báo chỉ được là Draft hoặc Submitted.");

        ConferenceId = conferenceId;
        Code = code.Trim();
        Title = title.Trim();
        Abstract = @abstract.Trim();
        SubmittedByUserId = submittedByUserId;
        PrimaryTopicId = primaryTopicId;
        Keywords = keywords?.Trim();
        DocumentId = documentId;
        Status = initialStatus;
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

    public ICollection<PaperStatusHistory> StatusHistories { get; private set; }
        = new List<PaperStatusHistory>();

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

    public void Submit(Guid submittedByUserId)
    {
        if (Status != PaperStatus.Draft)
            throw new InvalidOperationException("Chỉ có thể nộp bài báo đang ở trạng thái Nháp (Draft).");

        ChangeStatus(PaperStatus.Submitted, submittedByUserId);
    }

    public void ChangeStatus(PaperStatus newStatus, Guid? updatedByUserId = null)
    {
        if (Status == newStatus)
            return;

        if (!IsValidTransition(Status, newStatus))
        {
            throw new InvalidOperationException(
                $"Chuyển trạng thái bài báo không hợp lệ: không thể chuyển từ {Status} sang {newStatus}.");
        }

        Status = newStatus;
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    public static bool IsValidTransition(PaperStatus fromStatus, PaperStatus toStatus) =>
        (fromStatus, toStatus) switch
        {
            (PaperStatus.Draft, PaperStatus.Submitted) => true,
            (PaperStatus.Draft, PaperStatus.Withdrawn) => true,

            (PaperStatus.Submitted, PaperStatus.UnderReview) => true,
            (PaperStatus.Submitted, PaperStatus.RevisionRequired) => true,
            (PaperStatus.Submitted, PaperStatus.Accepted) => true,
            (PaperStatus.Submitted, PaperStatus.Rejected) => true,
            (PaperStatus.Submitted, PaperStatus.Withdrawn) => true,

            (PaperStatus.UnderReview, PaperStatus.RevisionRequired) => true,
            (PaperStatus.UnderReview, PaperStatus.Accepted) => true,
            (PaperStatus.UnderReview, PaperStatus.Rejected) => true,
            (PaperStatus.UnderReview, PaperStatus.Withdrawn) => true,

            (PaperStatus.RevisionRequired, PaperStatus.Submitted) => true,
            (PaperStatus.RevisionRequired, PaperStatus.UnderReview) => true,
            (PaperStatus.RevisionRequired, PaperStatus.Accepted) => true,
            (PaperStatus.RevisionRequired, PaperStatus.Rejected) => true,
            (PaperStatus.RevisionRequired, PaperStatus.Withdrawn) => true,

            _ => false
        };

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

