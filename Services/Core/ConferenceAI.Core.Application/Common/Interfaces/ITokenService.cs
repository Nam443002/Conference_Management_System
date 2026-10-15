using ConferenceAI.Core.Domain.Identity;

namespace ConferenceAI.Core.Application.Common.Interfaces;

public interface ITokenService
{
    string CreateAccessToken(
        User user,
        IReadOnlyCollection<string> roles);
}