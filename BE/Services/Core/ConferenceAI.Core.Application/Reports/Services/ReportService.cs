using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Papers;
using ConferenceAI.Constants.Reviews;
using ConferenceAI.Core.Application.Common.Interfaces;
using ConferenceAI.Core.Application.Reports.DTOs;
using ConferenceAI.Core.Domain.Identity;
using Microsoft.EntityFrameworkCore;

namespace ConferenceAI.Core.Application.Reports.Services;

public interface IReportService
{
    Task<ReportSummaryDto> GetSummaryAsync(Guid? conferenceId = null, CancellationToken ct = default);
}

public sealed class ReportService : IReportService
{
    private readonly IConferenceDbContext _db;
    private readonly ICurrentUserService _currentUserService;

    public ReportService(
        IConferenceDbContext db,
        ICurrentUserService currentUserService)
    {
        _db = db;
        _currentUserService = currentUserService;
    }

    public async Task<ReportSummaryDto> GetSummaryAsync(
        Guid? conferenceId = null,
        CancellationToken ct = default)
    {
        var currentUserId = _currentUserService.UserId
            ?? throw new UnauthorizedAccessException("Người dùng chưa đăng nhập.");
        var isAdmin = _currentUserService.IsInRole(RoleNames.Administrator);

        var confQuery = _db.Conferences.AsQueryable();
        if (!isAdmin)
            confQuery = confQuery.Where(c => c.CreatedBy == currentUserId);
        if (conferenceId.HasValue)
            confQuery = confQuery.Where(c => c.Id == conferenceId.Value);

        var conferences = await confQuery.ToListAsync(ct);
        var conferenceIds = conferences.Select(c => c.Id).ToList();

        var papers = await _db.Papers
            .Include(p => p.PrimaryTopic)
            .Include(p => p.ReviewAssignments)
                .ThenInclude(ra => ra.Review)
            .Where(p => conferenceIds.Contains(p.ConferenceId))
            .ToListAsync(ct);

        var totalSubmissions = papers.Count;
        var accepted = papers.Count(p => p.Status == PaperStatus.Accepted);
        var rejected = papers.Count(p => p.Status == PaperStatus.Rejected);
        var pending = totalSubmissions - accepted - rejected;

        var totalForPercent = totalSubmissions == 0 ? 1 : totalSubmissions;
        var acceptanceStats = new ReportAcceptanceDto
        {
            Total = totalSubmissions,
            Accepted = accepted,
            Rejected = rejected,
            Pending = pending,
            AcceptedPercent = totalSubmissions == 0 ? 0 : Math.Round((double)accepted * 100 / totalForPercent, 1),
            RejectedPercent = totalSubmissions == 0 ? 0 : Math.Round((double)rejected * 100 / totalForPercent, 1),
            PendingPercent = totalSubmissions == 0 ? 0 : Math.Round((double)pending * 100 / totalForPercent, 1)
        };

        var topicDistribution = papers
            .GroupBy(p => p.PrimaryTopic?.Name ?? "Chưa phân chủ đề")
            .Select(g => new ReportTopicStatDto
            {
                Topic = g.Key,
                Count = g.Count()
            })
            .OrderByDescending(x => x.Count)
            .ToList()
            .AsReadOnly();

        var timelineProgress = papers
            .GroupBy(p => new { p.CreatedAt.Year, p.CreatedAt.Month })
            .OrderBy(g => g.Key.Year)
            .ThenBy(g => g.Key.Month)
            .Select(g => new ReportMonthlyStatDto
            {
                Month = $"Th{g.Key.Month}/{g.Key.Year}",
                SubmittedCount = g.Count(),
                ReviewedCount = g.Count(p =>
                    p.ReviewAssignments.Any(ra => ra.Status == ReviewAssignmentStatus.Completed))
            })
            .ToList()
            .AsReadOnly();

        var completedAssignments = papers
            .SelectMany(p => p.ReviewAssignments)
            .Where(ra => ra.Status == ReviewAssignmentStatus.Completed &&
                         ra.Review != null &&
                         ra.Review.Status == ReviewStatus.Submitted)
            .ToList();

        var reviewerIds = completedAssignments.Select(ra => ra.ReviewerId).Distinct().ToList();
        var reviewerUsers = reviewerIds.Count == 0
            ? new Dictionary<Guid, User>()
            : await _db.Users
                .Where(u => reviewerIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, ct);

        var topReviewers = completedAssignments
            .GroupBy(ra => ra.ReviewerId)
            .Select(g => new
            {
                ReviewerId = g.Key,
                Count = g.Count(),
                AvgScore = Math.Round(g.Average(x => x.Review!.Score), 2)
            })
            .OrderByDescending(x => x.Count)
            .Take(10)
            .Select((x, idx) =>
            {
                var user = reviewerUsers.GetValueOrDefault(x.ReviewerId);
                return new ReportTopReviewerDto
                {
                    Rank = idx + 1,
                    Name = user?.FullName ?? "Phản biện viên",
                    Email = user?.Email ?? string.Empty,
                    ReviewedCount = x.Count,
                    AverageScore = x.AvgScore
                };
            })
            .ToList()
            .AsReadOnly();

        var totalReviewers = await _db.UserRoles
            .Where(ur => ur.Role.Name == RoleNames.Reviewer)
            .Select(ur => ur.UserId)
            .Distinct()
            .CountAsync(ct);

        var scopeName = conferenceId.HasValue && conferences.Count == 1
            ? $"{conferences[0].Acronym} - {conferences[0].Title}"
            : isAdmin
                ? "Toàn hệ thống ConferenceAI"
                : "Các hội thảo do bạn quản lý";

        return new ReportSummaryDto
        {
            ScopeName = scopeName,
            TotalConferences = conferences.Count,
            TotalSubmissions = totalSubmissions,
            TotalReviewers = totalReviewers,
            AcceptanceStats = acceptanceStats,
            TopicDistribution = topicDistribution,
            TimelineProgress = timelineProgress,
            TopReviewers = topReviewers
        };
    }
}
