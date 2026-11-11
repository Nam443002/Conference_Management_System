namespace ConferenceAI.Core.Application.Identity.DTOs;

public class UpdateUserRolesRequestDto
{
    public IReadOnlyList<string> Roles { get; set; } = Array.Empty<string>();
}

