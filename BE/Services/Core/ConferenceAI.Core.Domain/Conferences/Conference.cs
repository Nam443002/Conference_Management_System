using ConferenceAI.Constants.Conferences;
using ConferenceAI.Core.Domain.Papers;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Conferences;

public class Conference : AuditedEntity
{
    private Conference()
    {
    }

    public Conference(
        string title,
        string acronym,
        string description,
        DateTime startDate,
        DateTime endDate,
        Guid createdByUserId,
        string? theme = null,
        string? location = null,
        string? reviewCriteria = null)
    {
        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("Tên hội thảo không được để trống.");

        if (string.IsNullOrWhiteSpace(acronym))
            throw new ArgumentException("Tên viết tắt (Acronym) không được để trống.");

        var utcStart = ToUtc(startDate);
        var utcEnd = ToUtc(endDate);

        if (utcStart >= utcEnd)
            throw new ArgumentException("Thời gian bắt đầu hội thảo phải trước thời gian kết thúc.");

        Title = title.Trim();
        Acronym = acronym.Trim().ToUpperInvariant();
        Description = description.Trim();
        StartDate = utcStart;
        EndDate = utcEnd;
        Theme = theme?.Trim();
        Location = location?.Trim();
        ReviewCriteria = reviewCriteria?.Trim();
        Status = ConferenceStatus.Draft;
        CreatedBy = createdByUserId;
        CreatedAt = DateTime.UtcNow;
    }

    public string Title { get; private set; } = string.Empty;

    public string Acronym { get; private set; } = string.Empty;

    public string Description { get; private set; } = string.Empty;

    public string? Theme { get; private set; }

    public DateTime StartDate { get; private set; }

    public DateTime EndDate { get; private set; }

    public string? Location { get; private set; }

    public string? ReviewCriteria { get; private set; }

    public ConferenceStatus Status { get; private set; }

    public ICollection<Topic> Topics { get; private set; }
        = new List<Topic>();

    public ICollection<Deadline> Deadlines { get; private set; }
        = new List<Deadline>();

    public ICollection<ReviewCriterion> ReviewCriteriaList { get; private set; }
        = new List<ReviewCriterion>();

    public ICollection<Paper> Papers { get; private set; }
        = new List<Paper>();

    // Overload phục vụ lời gọi từ ConferenceService của nhánh Tuan.
    public void Update(
        string title,
        string acronym,
        string description,
        DateTime startDate,
        DateTime endDate,
        string? theme,
        string? location,
        Guid? updatedByUserId)
    {
        Update(
            title,
            acronym,
            description,
            startDate,
            endDate,
            theme,
            location,
            null,
            updatedByUserId);
    }

    // Giữ chữ ký gốc của main để tương thích với chức năng ReviewCriteria.
    public void Update(
        string title,
        string acronym,
        string description,
        DateTime startDate,
        DateTime endDate,
        string? theme = null,
        string? location = null,
        string? reviewCriteria = null,
        Guid? updatedByUserId = null)
    {
        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("Tên hội thảo không được để trống.");

        if (string.IsNullOrWhiteSpace(acronym))
            throw new ArgumentException("Tên viết tắt (Acronym) không được để trống.");

        var utcStart = ToUtc(startDate);
        var utcEnd = ToUtc(endDate);

        if (utcStart >= utcEnd)
            throw new ArgumentException("Thời gian bắt đầu hội thảo phải trước thời gian kết thúc.");

        Title = title.Trim();
        Acronym = acronym.Trim().ToUpperInvariant();
        Description = description.Trim();
        StartDate = utcStart;
        EndDate = utcEnd;
        Theme = theme?.Trim();
        Location = location?.Trim();

        if (reviewCriteria != null)
        {
            ReviewCriteria = string.IsNullOrWhiteSpace(reviewCriteria)
                ? null
                : reviewCriteria.Trim();
        }

        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    public void UpdateReviewCriteria(
        string? reviewCriteria,
        Guid? updatedByUserId = null)
    {
        ReviewCriteria = string.IsNullOrWhiteSpace(reviewCriteria)
            ? null
            : reviewCriteria.Trim();

        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    public void Publish(Guid? updatedByUserId = null) =>
        ChangeStatus(ConferenceStatus.OpenForSubmission, updatedByUserId);

    public void CloseSubmission(Guid? updatedByUserId = null) =>
        ChangeStatus(ConferenceStatus.SubmissionClosed, updatedByUserId);

    public void ReopenSubmission(Guid? updatedByUserId = null) =>
        ChangeStatus(ConferenceStatus.OpenForSubmission, updatedByUserId);

    public void StartReview(Guid? updatedByUserId = null) =>
        ChangeStatus(ConferenceStatus.UnderReview, updatedByUserId);

    public void Complete(Guid? updatedByUserId = null) =>
        ChangeStatus(ConferenceStatus.Completed, updatedByUserId);

    public void Archive(Guid? updatedByUserId = null) =>
        ChangeStatus(ConferenceStatus.Archived, updatedByUserId);

    public void ChangeStatus(
        ConferenceStatus newStatus,
        Guid? updatedByUserId = null)
    {
        if (Status == newStatus)
            return;

        var isValidTransition = (Status, newStatus) switch
        {
            (ConferenceStatus.Draft, ConferenceStatus.OpenForSubmission) => true,
            (ConferenceStatus.OpenForSubmission, ConferenceStatus.SubmissionClosed) => true,
            (ConferenceStatus.SubmissionClosed, ConferenceStatus.OpenForSubmission) => true,
            (ConferenceStatus.SubmissionClosed, ConferenceStatus.UnderReview) => true,
            (ConferenceStatus.UnderReview, ConferenceStatus.Completed) => true,
            (ConferenceStatus.Completed, ConferenceStatus.Archived) => true,
            _ => false
        };

        if (!isValidTransition)
        {
            throw new InvalidOperationException(
                $"Chuyển trạng thái hội thảo không hợp lệ. Không thể chuyển từ {Status} sang {newStatus}. " +
                "Quy trình chuyển đổi trạng thái phải tuân thủ tuần tự: " +
                "Draft -> OpenForSubmission -> SubmissionClosed -> UnderReview -> Completed -> Archived.");
        }

        Status = newStatus;
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    private static DateTime ToUtc(DateTime dt)
    {
        return dt.Kind switch
        {
            DateTimeKind.Utc => dt,
            DateTimeKind.Local => dt.ToUniversalTime(),
            _ => DateTime.SpecifyKind(dt, DateTimeKind.Utc)
        };
    }
}