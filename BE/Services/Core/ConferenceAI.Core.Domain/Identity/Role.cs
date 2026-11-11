using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Identity;

public class Role : AuditedEntity
{
    private Role()
    {
    }

    public Role(
        string name,
        string? description = null)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException(
                "Tên vai trò không được để trống.");
        }

        Name = name.Trim();
        Description = description?.Trim();
    }

    public string Name { get; private set; } = string.Empty;

    public string? Description { get; private set; }

    public ICollection<UserRole> UserRoles { get; private set; }
        = new List<UserRole>();

    public void UpdateDescription(string? description)
    {
        Description = description?.Trim();
    }
}