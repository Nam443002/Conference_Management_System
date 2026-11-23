using ConferenceAI.Constants.Papers;
using ConferenceAI.Core.Domain.Papers;

namespace ConferenceAI.Domain.Tests;

public class PaperDomainTests
{
    private readonly Guid _conferenceId = Guid.NewGuid();
    private readonly Guid _authorId = Guid.NewGuid();

    [Fact]
    public void Constructor_ValidInputs_CreatesPaper()
    {
        var paper = new Paper(
            _conferenceId,
            "PAPER-001",
            "Deep Learning in Education",
            "This paper explores...",
            _authorId,
            null,
            "AI, Deep Learning");

        Assert.Equal(_conferenceId, paper.ConferenceId);
        Assert.Equal("PAPER-001", paper.Code);
        Assert.Equal("Deep Learning in Education", paper.Title);
        Assert.Equal("This paper explores...", paper.Abstract);
        Assert.Equal(_authorId, paper.SubmittedByUserId);
        Assert.Equal(PaperStatus.Submitted, paper.Status);
        Assert.Equal("AI, Deep Learning", paper.Keywords);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void Constructor_EmptyCode_ThrowsArgumentException(string? invalidCode)
    {
        Assert.Throws<ArgumentException>(() => new Paper(
            _conferenceId,
            invalidCode!,
            "Title",
            "Abstract",
            _authorId));
    }

    [Fact]
    public void Constructor_EmptyConferenceId_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new Paper(
            Guid.Empty,
            "P01",
            "Title",
            "Abstract",
            _authorId));
    }

    [Fact]
    public void Constructor_EmptySubmittedByUserId_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new Paper(
            _conferenceId,
            "P01",
            "Title",
            "Abstract",
            Guid.Empty));
    }

    [Fact]
    public void SetAiAnalysisResult_UpdatesProperties()
    {
        var paper = new Paper(
            _conferenceId, "P01", "Title", "Abstract", _authorId);

        paper.SetAiAnalysisResult(
            "AI summary text",
            0.95,
            12.5m,
            "PASSED",
            _authorId);

        Assert.Equal("AI summary text", paper.AiSummary);
        Assert.Equal(0.95, paper.AiConfidence);
        Assert.Equal(12.5m, paper.PlagiarismRate);
        Assert.Equal("PASSED", paper.PlagiarismStatus);
        Assert.Equal(_authorId, paper.UpdatedBy);
    }

    [Fact]
    public void ChangeStatus_UpdatesStatus()
    {
        var paper = new Paper(
            _conferenceId, "P01", "Title", "Abstract", _authorId);

        paper.ChangeStatus(PaperStatus.UnderReview, _authorId);
        Assert.Equal(PaperStatus.UnderReview, paper.Status);

        paper.ChangeStatus(PaperStatus.Accepted, _authorId);
        Assert.Equal(PaperStatus.Accepted, paper.Status);
    }
}
