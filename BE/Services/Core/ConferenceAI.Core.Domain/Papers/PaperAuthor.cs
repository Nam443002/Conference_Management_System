using ConferenceAI.EntitiesBase;

namespace ConferenceAI.Core.Domain.Papers;

public class PaperAuthor : BaseEntity
{
    private PaperAuthor()
    {
    }

    public PaperAuthor(
        Guid paperId,
        string fullName,
        string email,
        string organization,
        string country,
        bool isCorresponding = false,
        int displayOrder = 1)
    {
        if (paperId == Guid.Empty)
            throw new ArgumentException("Id bài báo không hợp lệ.");

        if (string.IsNullOrWhiteSpace(fullName))
            throw new ArgumentException("Họ tên tác giả không được để trống.");

        if (string.IsNullOrWhiteSpace(email))
            throw new ArgumentException("Email tác giả không được để trống.");

        PaperId = paperId;
        FullName = fullName.Trim();
        Email = email.Trim().ToLowerInvariant();
        Organization = organization.Trim();
        Country = country.Trim();
        IsCorresponding = isCorresponding;
        DisplayOrder = displayOrder;
    }

    public Guid PaperId { get; private set; }

    public Paper Paper { get; private set; } = null!;

    public string FullName { get; private set; } = string.Empty;

    public string Email { get; private set; } = string.Empty;

    public string Organization { get; private set; } = string.Empty;

    public string Country { get; private set; } = string.Empty;

    public bool IsCorresponding { get; private set; }

    public int DisplayOrder { get; private set; }

    public void Update(
        string fullName,
        string email,
        string organization,
        string country,
        bool isCorresponding,
        int displayOrder)
    {
        if (string.IsNullOrWhiteSpace(fullName))
            throw new ArgumentException("Họ tên tác giả không được để trống.");

        if (string.IsNullOrWhiteSpace(email))
            throw new ArgumentException("Email tác giả không được để trống.");

        FullName = fullName.Trim();
        Email = email.Trim().ToLowerInvariant();
        Organization = organization.Trim();
        Country = country.Trim();
        IsCorresponding = isCorresponding;
        DisplayOrder = displayOrder;
    }
}

