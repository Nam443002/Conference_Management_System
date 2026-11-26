using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using ConferenceAI.Core.Application.Common.Interfaces;
using Microsoft.AspNetCore.Http;

namespace ConferenceAI.Core.Infrastructure.Authentication;

public sealed class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public Guid? UserId
    {
        get
        {
            var value = _httpContextAccessor
                .HttpContext?
                .User?
                .FindFirstValue(ClaimTypes.NameIdentifier)
                ?? _httpContextAccessor
                    .HttpContext?
                    .User?
                    .FindFirstValue(JwtClaimTypes.Sub);

            return Guid.TryParse(value, out var id) ? id : null;
        }
    }

    public string? Email =>
        _httpContextAccessor.HttpContext?.User?.FindFirst(ClaimTypes.Email)?.Value
        ?? _httpContextAccessor.HttpContext?.User?.FindFirst(JwtRegisteredClaimNames.Email)?.Value;

    public IReadOnlyCollection<string> Roles =>
        _httpContextAccessor.HttpContext?.User?.FindAll(ClaimTypes.Role)
            .Select(c => c.Value)
            .ToList()
            .AsReadOnly()
        ?? (IReadOnlyCollection<string>)Array.Empty<string>();

    public bool IsAuthenticated =>
        _httpContextAccessor
            .HttpContext?
            .User?
            .Identity?
            .IsAuthenticated
        ?? false;

    public bool IsInRole(string roleName) =>
        _httpContextAccessor
            .HttpContext?
            .User?
            .IsInRole(roleName)
        ?? false;

    private static class JwtClaimTypes
    {
        public const string Sub = "sub";
    }
}
