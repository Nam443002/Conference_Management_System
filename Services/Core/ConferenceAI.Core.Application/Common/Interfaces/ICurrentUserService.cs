namespace ConferenceAI.Core.Application.Common.Interfaces;

public interface ICurrentUserService
{
    Guid? UserId { get; }

    bool IsAuthenticated { get; }

    bool IsInRole(string roleName);
}
