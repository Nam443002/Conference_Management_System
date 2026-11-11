using ConferenceAI.Constants.Conferences;

namespace ConferenceAI.Core.Application.Conferences.DTOs;

public class ConferenceDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Acronym { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string? Theme { get; init; }
    public DateTime StartDate { get; init; }
    public DateTime EndDate { get; init; }
    public string? Location { get; init; }
    public string? ReviewCriteria { get; init; }
    public ConferenceStatus Status { get; init; }
    public Guid? CreatedBy { get; init; }
    public DateTime CreatedAt { get; init; }
    public IReadOnlyList<TopicDto> Topics { get; init; } = Array.Empty<TopicDto>();
    public IReadOnlyList<DeadlineDto> Deadlines { get; init; } = Array.Empty<DeadlineDto>();
}

