using ConferenceAI.Core.Application.Common.Models;
using ConferenceAI.Core.Domain.Identity;

namespace ConferenceAI.Core.Application.Common.Interfaces;

public interface ITokenService
{
    TokenResult CreateAccessToken(
        User user,
        IReadOnlyCollection<string> roles);
}