using System.Diagnostics.CodeAnalysis;
using System.Security.Claims;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Sessions;
using Microsoft.EntityFrameworkCore;

namespace FamilyCalendar.Api.Families;

/// <summary>Who asked to manage a Family: its Owner, or anybody else together with the answer they get.</summary>
public sealed class OwnerCheck
{
    private OwnerCheck(Member? owner, IResult? refusal) => (Owner, Refusal) = (owner, refusal);

    public Member? Owner { get; }

    public IResult? Refusal { get; }

    [MemberNotNullWhen(true, nameof(Owner))]
    [MemberNotNullWhen(false, nameof(Refusal))]
    public bool IsOwner => Owner is not null;

    public static OwnerCheck Allowed(Member owner) => new(owner, null);

    public static OwnerCheck Refused(IResult refusal) => new(null, refusal);
}

/// <summary>Only an Owner manages a Family's Members and Invites.</summary>
public static class Owners
{
    public static async Task<OwnerCheck> FindAsync(
        Guid familyId, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        var accountId = principal.FindAccountId()!.Value;
        var me = await db.Members.AsNoTracking()
            .SingleOrDefaultAsync(m => m.FamilyId == familyId && m.AccountId == accountId, ct);
        return me switch
        {
            // The same answer whether the Family belongs to somebody else or does not exist.
            null => OwnerCheck.Refused(Results.Problem(statusCode: StatusCodes.Status404NotFound)),
            { Role: not MemberRole.Owner } => OwnerCheck.Refused(Results.Problem(statusCode: StatusCodes.Status403Forbidden)),
            _ => OwnerCheck.Allowed(me),
        };
    }
}
