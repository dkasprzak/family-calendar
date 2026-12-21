using System.Security.Claims;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Sessions;
using Microsoft.EntityFrameworkCore;

namespace FamilyCalendar.Api.Families;

/// <summary>Only an Owner manages a Family's Members and Invites.</summary>
public static class Owners
{
    /// <returns>The Owner who is asking, or the answer for anybody else.</returns>
    public static async Task<(Member? Owner, IResult? Refusal)> FindAsync(
        Guid familyId, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        var accountId = principal.FindAccountId()!.Value;
        var me = await db.Members.AsNoTracking()
            .SingleOrDefaultAsync(m => m.FamilyId == familyId && m.AccountId == accountId, ct);
        return me switch
        {
            // The same answer whether the Family belongs to somebody else or does not exist.
            null => (null, Results.Problem(statusCode: StatusCodes.Status404NotFound)),
            { Role: not MemberRole.Owner } => (null, Results.Problem(statusCode: StatusCodes.Status403Forbidden)),
            _ => (me, null),
        };
    }
}
