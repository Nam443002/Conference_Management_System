namespace ConferenceAI.EntitiesBase;

public abstract class BaseEntity
{
    public Guid Id { get; protected set; } = Guid.NewGuid();
}