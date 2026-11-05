using ConferenceAI.Constants.Conferences;

namespace ConferenceAI.Core.Application.Conferences.DTOs;

public class DeadlineDto
{
    public Guid Id { get; init; }
    public Guid ConferenceId { get; init; }
    public DeadlineType Type { get; init; }
    public string Name { get; init; } = string.Empty;
    public DateTime DueDate { get; init; }
    public string? Description { get; init; }
    public DateTime CreatedAt { get; init; }
}

public class CreateDeadlineDto
{
    public DeadlineType Type { get; init; } = DeadlineType.Other;
    public string Name { get; init; } = string.Empty;
    public DateTime DueDate { get; init; }
    public string? Description { get; init; }
}

public class UpdateDeadlineDto
{
    public DeadlineType? Type { get; init; }
    public string Name { get; init; } = string.Empty;
    public DateTime DueDate { get; init; }
    public string? Description { get; init; }
}
