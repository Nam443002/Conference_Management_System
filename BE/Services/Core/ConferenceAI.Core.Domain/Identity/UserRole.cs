namespace ConferenceAI.Core.Domain.Identity;

public class UserRole
{
    private UserRole()
    {
    }

    public UserRole(
        Guid userId,
        Guid roleId,
        Guid? assignedBy = null)
    {
        UserId = userId;
        RoleId = roleId;
        AssignedBy = assignedBy;
        AssignedAt = DateTime.UtcNow;
    }

    public Guid UserId { get; private set; }

    public User User { get; private set; } = null!;

    public Guid RoleId { get; private set; }

    public Role Role { get; private set; } = null!;

    public DateTime AssignedAt { get; private set; }

    public Guid? AssignedBy { get; private set; }
}