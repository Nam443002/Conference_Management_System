using ConferenceAI.Constants.Conferences;

namespace ConferenceAI.Core.Application.Conferences.DTOs;

public class TopicDto
{
    public Guid Id { get; init; }
    public Guid ConferenceId { get; init; }
    public string Name { get; init; } = string.Empty;
    public string? Description { get; init; }
    public TopicStatus Status { get; init; }
    public DateTime CreatedAt { get; init; }
}

public class CreateTopicDto
{
    public string Name { get; init; } = string.Empty;
    public string? Description { get; init; }
    public TopicStatus Status { get; init; } = TopicStatus.Active;
}

public class UpdateTopicDto
{
    public string Name { get; init; } = string.Empty;
    public string? Description { get; init; }
    public TopicStatus? Status { get; init; }
}

public class ChangeTopicStatusDto
{
    public TopicStatus Status { get; init; }
}
