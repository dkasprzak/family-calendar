using System.Security.Claims;

namespace FamilyCalendar.Api.Sessions;

public static class SessionClaims
{
    public const string Email = "email";
    public const string AccountId = "account_id";

    extension(ClaimsPrincipal principal)
    {
        /// <summary>The email this device has confirmed, whether or not it has an Account.</summary>
        public string? FindConfirmedEmail() => principal.FindFirstValue(Email);

        public Guid? FindAccountId() => Guid.TryParse(principal.FindFirstValue(AccountId), out var id) ? id : null;
    }
}
