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

    public void Update(
        DecisionType decisionType,
        string? commentsToAuthor = null,
        string? internalNotes = null,
        Guid? updatedByUserId = null)
    {
        DecisionType = decisionType;
        DecisionDate = DateTime.UtcNow;
        CommentsToAuthor = commentsToAuthor?.Trim();
        InternalNotes = internalNotes?.Trim();
        UpdatedAt = DateTime.UtcNow;
        UpdatedBy = updatedByUserId;
    }
}

