namespace ConferenceAI.Core.Application.Conferences.DTOs;

public class CreateConferenceDto
{
    public string Title { get; init; } = string.Empty;
    public string Acronym { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string? Theme { get; init; }
    public DateTime StartDate { get; init; }
    public DateTime EndDate { get; init; }
    public string? Location { get; init; }
    public string? ReviewCriteria { get; init; }
}

