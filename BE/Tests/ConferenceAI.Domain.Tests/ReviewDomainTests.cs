using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Domain.Reviews;

namespace ConferenceAI.Domain.Tests;

public class ReviewDomainTests
{
    private readonly Guid _assignmentId = Guid.NewGuid();
    private readonly Guid _reviewerId = Guid.NewGuid();

    [Fact]
    public void Constructor_ValidInputs_CreatesReview()
    {
        var review = new Review(
            _assignmentId,
            8.5,
            "Good paper with clear methodology.",
            DecisionType.Accept,
            "Clear writing, solid experiments.",
            "Needs more comparison with baselines.",
            "Detailed comments here...",
            "Confidential note to chair",
            _reviewerId);

        Assert.Equal(_assignmentId, review.AssignmentId);
        Assert.Equal(8.5, review.Score);
        Assert.Equal("Good paper with clear methodology.", review.EvaluationSummary);
        Assert.Equal(DecisionType.Accept, review.Recommendation);
        Assert.Equal("Clear writing, solid experiments.", review.Strengths);
        Assert.Equal("Needs more comparison with baselines.", review.Weaknesses);
        Assert.Equal(_reviewerId, review.CreatedBy);
    }

    [Fact]
    public void Constructor_EmptyAssignmentId_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new Review(
            Guid.Empty,
            7.0,
            "Summary",
            DecisionType.Accept));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void Constructor_EmptySummary_ThrowsArgumentException(string? invalidSummary)
    {
        Assert.Throws<ArgumentException>(() => new Review(
            _assignmentId,
            7.0,
            invalidSummary!,
            DecisionType.Accept));
    }

    [Fact]
    public void Update_ValidInputs_UpdatesReview()
    {
        var review = new Review(
            _assignmentId, 6.0, "Initial summary", DecisionType.MinorRevision, reviewerUserId: _reviewerId);

        review.Update(
            9.0,
            "Updated summary",
            DecisionType.Accept,
            "New strengths",
            "New weaknesses",
            "New comments",
            "New note",
            _reviewerId);

        Assert.Equal(9.0, review.Score);
        Assert.Equal("Updated summary", review.EvaluationSummary);
        Assert.Equal(DecisionType.Accept, review.Recommendation);
        Assert.Equal(_reviewerId, review.UpdatedBy);
        Assert.NotNull(review.UpdatedAt);
    }
}
