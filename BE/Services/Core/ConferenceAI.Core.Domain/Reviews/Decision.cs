using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Domain.Papers;
using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Reviews;

public class Decision : AuditedEntity
{
    private Decision()
    {
    }

    public Decision(
        Guid paperId,
        DecisionType decisionType,
        Guid decidedByUserId,
        string? commentsToAuthor = null,
        string? internalNotes = null)
    {
        if (paperId == Guid.Empty)
            throw new ArgumentException("Id bài báo không hợp lệ.");

        if (decidedByUserId == Guid.Empty)
            throw new ArgumentException("Người ra quyết định không hợp lệ.");

        PaperId = paperId;
        DecisionType = decisionType;
        DecidedByUserId = decidedByUserId;
        DecisionDate = DateTime.UtcNow;
        CommentsToAuthor = commentsToAuthor?.Trim();
        InternalNotes = internalNotes?.Trim();
        IsPublished = false;
        CreatedBy = decidedByUserId;
        CreatedAt = DateTime.UtcNow;
    }

    public Guid PaperId { get; private set; }

    public Paper Paper { get; private set; } = null!;

    public DecisionType DecisionType { get; private set; }

    public DateTime DecisionDate { get; private set; }

    public Guid DecidedByUserId { get; private set; }

    public string? CommentsToAuthor { get; private set; }

    public string? InternalNotes { get; private set; }

    public bool IsPublished { get; private set; }

    public DateTime? PublishedAt { get; private set; }

    public Guid? PublishedByUserId { get; private set; }

    public void Update(
        DecisionType decisionType,
        string? commentsToAuthor = null,
        string? internalNotes = null,
        Guid? updatedByUserId = null)
    {
        if (IsPublished)
            throw new InvalidOperationException("Quyết định đã được công bố, không thể chỉnh sửa trực tiếp.");

        DecisionType = decisionType;
        DecisionDate = DateTime.UtcNow;
        CommentsToAuthor = commentsToAuthor?.Trim();
        InternalNotes = internalNotes?.Trim();
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }

    public void Publish(Guid publishedByUserId)
    {
        if (publishedByUserId == Guid.Empty)
            throw new ArgumentException("Người công bố quyết định không hợp lệ.");

        if (IsPublished)
            throw new InvalidOperationException("Quyết định đã được công bố trước đó.");

        IsPublished = true;
        PublishedAt = DateTime.UtcNow;
        PublishedByUserId = publishedByUserId;
        UpdatedAt = PublishedAt;
        UpdatedBy = publishedByUserId;
    }
}
