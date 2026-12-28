namespace ConferenceAI.Core.Application.Reports.DTOs;

public sealed class ReportTopicStatDto
{
    public string Topic { get; init; } = string.Empty;
    public int Count { get; init; }
}

public sealed class ReportMonthlyStatDto
{
    public string Month { get; init; } = string.Empty;
    public int SubmittedCount { get; init; }
    public int ReviewedCount { get; init; }
}

public sealed class ReportAcceptanceDto
{
    public int Total { get; init; }
    public int Accepted { get; init; }
    public int Rejected { get; init; }
    public int Pending { get; init; }
    public double AcceptedPercent { get; init; }
    public double RejectedPercent { get; init; }
    public double PendingPercent { get; init; }
}

public sealed class ReportTopReviewerDto
{
    public int Rank { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public int ReviewedCount { get; init; }
    public double AverageScore { get; init; }
}

public sealed class ReportSummaryDto
{
    public string ScopeName { get; init; } = string.Empty;
    public int TotalConferences { get; init; }
    public int TotalSubmissions { get; init; }
    public int TotalReviewers { get; init; }
    public ReportAcceptanceDto AcceptanceStats { get; init; } = new();
    public IReadOnlyList<ReportTopicStatDto> TopicDistribution { get; init; } = Array.Empty<ReportTopicStatDto>();
    public IReadOnlyList<ReportMonthlyStatDto> TimelineProgress { get; init; } = Array.Empty<ReportMonthlyStatDto>();
    public IReadOnlyList<ReportTopReviewerDto> TopReviewers { get; init; } = Array.Empty<ReportTopReviewerDto>();
}
