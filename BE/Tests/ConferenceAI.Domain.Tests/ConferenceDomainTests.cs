using ConferenceAI.Constants.Conferences;
using ConferenceAI.Core.Domain.Conferences;

namespace ConferenceAI.Domain.Tests;

public class ConferenceDomainTests
{
    private readonly Guid _userId = Guid.NewGuid();

    [Fact]
    public void Constructor_ValidInputs_CreatesConferenceWithDraftStatus()
    {
        var start = DateTime.UtcNow.AddDays(10);
        var end = DateTime.UtcNow.AddDays(12);

        var conf = new Conference(
            "International Conference on AI",
            "icai-2026",
            "Description of the conference",
            start,
            end,
            _userId,
            "Artificial Intelligence",
            "Hanoi, Vietnam");

        Assert.Equal("International Conference on AI", conf.Title);
        Assert.Equal("ICAI-2026", conf.Acronym); // Must be uppercase
        Assert.Equal(ConferenceStatus.Draft, conf.Status);
        Assert.Equal(_userId, conf.CreatedBy);
        Assert.True(conf.CreatedAt <= DateTime.UtcNow);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void Constructor_InvalidTitle_ThrowsArgumentException(string? invalidTitle)
    {
        var start = DateTime.UtcNow.AddDays(1);
        var end = DateTime.UtcNow.AddDays(2);

        Assert.Throws<ArgumentException>(() => new Conference(
            invalidTitle!,
            "CONF",
            "Desc",
            start,
            end,
            _userId));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void Constructor_InvalidAcronym_ThrowsArgumentException(string? invalidAcronym)
    {
        var start = DateTime.UtcNow.AddDays(1);
        var end = DateTime.UtcNow.AddDays(2);

        Assert.Throws<ArgumentException>(() => new Conference(
            "Valid Title",
            invalidAcronym!,
            "Desc",
            start,
            end,
            _userId));
    }

    [Fact]
    public void Constructor_StartDateAfterEndDate_ThrowsArgumentException()
    {
        var start = DateTime.UtcNow.AddDays(10);
        var end = DateTime.UtcNow.AddDays(5);

        Assert.Throws<ArgumentException>(() => new Conference(
            "Title",
            "ACR",
            "Desc",
            start,
            end,
            _userId));
    }

    [Fact]
    public void StatusTransitions_WorkCorrectly()
    {
        var conf = new Conference(
            "Title", "ACR", "Desc",
            DateTime.UtcNow.AddDays(1), DateTime.UtcNow.AddDays(3),
            _userId);

        Assert.Equal(ConferenceStatus.Draft, conf.Status);

        conf.Publish(_userId);
        Assert.Equal(ConferenceStatus.OpenForSubmission, conf.Status);

        conf.CloseSubmission(_userId);
        Assert.Equal(ConferenceStatus.SubmissionClosed, conf.Status);

        conf.StartReview(_userId);
        Assert.Equal(ConferenceStatus.UnderReview, conf.Status);

        conf.Complete(_userId);
        Assert.Equal(ConferenceStatus.Completed, conf.Status);

        conf.Archive(_userId);
        Assert.Equal(ConferenceStatus.Archived, conf.Status);
    }

    [Fact]
    public void Update_ValidInputs_UpdatesProperties()
    {
        var conf = new Conference(
            "Title", "ACR", "Desc",
            DateTime.UtcNow.AddDays(1), DateTime.UtcNow.AddDays(3),
            _userId);

        var newStart = DateTime.UtcNow.AddDays(5);
        var newEnd = DateTime.UtcNow.AddDays(8);

        conf.Update(
            "New Title",
            "new-acr",
            "New Desc",
            newStart,
            newEnd,
            "New Theme",
            "Danang",
            "Criteria",
            _userId);

        Assert.Equal("New Title", conf.Title);
        Assert.Equal("NEW-ACR", conf.Acronym);
        Assert.Equal("New Desc", conf.Description);
        Assert.Equal("New Theme", conf.Theme);
        Assert.Equal("Danang", conf.Location);
        Assert.Equal("Criteria", conf.ReviewCriteria);
        Assert.Equal(_userId, conf.UpdatedBy);
    }
}
