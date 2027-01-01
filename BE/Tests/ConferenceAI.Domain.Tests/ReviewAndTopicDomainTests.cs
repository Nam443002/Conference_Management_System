using ConferenceAI.Constants.Conferences;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Domain.Conferences;
using ConferenceAI.Core.Domain.Reviews;

namespace ConferenceAI.Domain.Tests;

public class ReviewAndTopicDomainTests
{
    [Fact]
    public void Decision_ValidInputs_CreatesAndUpdates()
    {
        var paperId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var decision = new Decision(paperId, DecisionType.Accept, userId, "  Good paper  ", "  Strong accept  ");

        Assert.Equal(paperId, decision.PaperId);
        Assert.Equal(DecisionType.Accept, decision.DecisionType);
        Assert.Equal("Good paper", decision.CommentsToAuthor);
        Assert.Equal("Strong accept", decision.InternalNotes);

        decision.Update(DecisionType.MinorRevision, "Fix typos", "Minor", userId);
        Assert.Equal(DecisionType.MinorRevision, decision.DecisionType);
        Assert.Equal("Fix typos", decision.CommentsToAuthor);
        Assert.Equal("Minor", decision.InternalNotes);
    }

    [Fact]
    public void Decision_EmptyIds_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new Decision(Guid.Empty, DecisionType.Accept, Guid.NewGuid()));
        Assert.Throws<ArgumentException>(() => new Decision(Guid.NewGuid(), DecisionType.Accept, Guid.Empty));
    }

    [Fact]
    public void ReviewAssignment_Lifecycle_TransitionsCorrectly()
    {
        var assignment = new ReviewAssignment(Guid.NewGuid(), Guid.NewGuid(), DateTime.UtcNow.AddDays(7), "  Please review  ");
        Assert.Equal(ReviewAssignmentStatus.Assigned, assignment.Status);
        Assert.Equal("Please review", assignment.InvitationNote);

        assignment.AcceptInvitation();
        Assert.Equal(ReviewAssignmentStatus.Accepted, assignment.Status);
        Assert.NotNull(assignment.ResponseDate);

        assignment.DeclineInvitation("  Busy  ");
        Assert.Equal(ReviewAssignmentStatus.Declined, assignment.Status);
        Assert.Equal("Busy", assignment.ResponseReason);
    }

    [Fact]
    public void ReviewAssignment_EmptyIds_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new ReviewAssignment(Guid.Empty, Guid.NewGuid(), DateTime.UtcNow));
        Assert.Throws<ArgumentException>(() => new ReviewAssignment(Guid.NewGuid(), Guid.Empty, DateTime.UtcNow));
    }

    [Fact]
    public void ReviewCriteriaScore_ValidInputs_CreatesAndUpdatesScore()
    {
        var score = new ReviewCriteriaScore(Guid.NewGuid(), Guid.NewGuid(), 8.5, "  Clear  ");
        Assert.Equal(8.5, score.Score);
        Assert.Equal("Clear", score.Comments);

        score.UpdateScore(9.0, "  Excellent  ");
        Assert.Equal(9.0, score.Score);
        Assert.Equal("Excellent", score.Comments);
    }

    [Fact]
    public void ReviewCriteriaScore_EmptyIds_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new ReviewCriteriaScore(Guid.Empty, Guid.NewGuid(), 5.0));
        Assert.Throws<ArgumentException>(() => new ReviewCriteriaScore(Guid.NewGuid(), Guid.Empty, 5.0));
    }

    [Fact]
    public void Topic_ValidInputs_CreatesActivatesDeactivatesAndUpdates()
    {
        var topic = new Topic(Guid.NewGuid(), "  Machine Learning  ", "  AI track  ");
        Assert.Equal("Machine Learning", topic.Name);
        Assert.Equal("AI track", topic.Description);
        Assert.Equal(TopicStatus.Active, topic.Status);

        topic.Deactivate();
        Assert.Equal(TopicStatus.Inactive, topic.Status);

        topic.Activate();
        Assert.Equal(TopicStatus.Active, topic.Status);

        topic.Update("Deep Learning", "Updated");
        Assert.Equal("Deep Learning", topic.Name);
        Assert.Equal("Updated", topic.Description);
    }

    [Fact]
    public void Topic_InvalidInputs_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new Topic(Guid.Empty, "AI"));
        Assert.Throws<ArgumentException>(() => new Topic(Guid.NewGuid(), "   "));
        var topic = new Topic(Guid.NewGuid(), "AI");
        Assert.Throws<ArgumentException>(() => topic.Update(""));
    }
}

