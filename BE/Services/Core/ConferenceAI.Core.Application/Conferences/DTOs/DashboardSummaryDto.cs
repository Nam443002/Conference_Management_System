using ConferenceAI.Core.Application.Audit.DTOs;

namespace ConferenceAI.Core.Application.Conferences.DTOs;

public class DashboardSummaryDto
{
    public int TotalUsers { get; set; }
    public int TotalAuthors { get; set; }
    public int TotalReviewers { get; set; }
    public int PendingReviewerRequests { get; set; }

    public int TotalConferences { get; set; }
    public int OpenConferences { get; set; }
    public int UnderReviewConferences { get; set; }
    public int CompletedConferences { get; set; }

    public int TotalTopics { get; set; }

    public IReadOnlyList<AuditLogDto> RecentAuditLogs { get; set; } = Array.Empty<AuditLogDto>();
}

