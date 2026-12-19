using System.Security.Claims;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Sessions;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FamilyCalendar.Api.Families;

public static class MemberEndpoints
{
    /// <param name="Id">Chosen by the app, so that repeating a request whose answer got lost is harmless.</param>
    private sealed record AddMemberBody(Guid? Id, string? Name);

    private sealed record RenameMemberBody(string? Name);

    public static void MapMembers(this RouteGroupBuilder api)
    {
        api.MapPost("/families/{familyId:guid}/members", AddMember);
        api.MapPut("/families/{familyId:guid}/members/{memberId:guid}", RenameMember);
    }

    private static async Task<IResult> AddMember(
        Guid familyId, AddMemberBody body, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        var name = body.Name?.Trim() ?? "";
        var errors = NameErrors(name);
        if (body.Id is null || body.Id == Guid.Empty)
        {
            errors["id"] = ["Required."];
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        if (await RefuseUnlessOwner(familyId, principal, db, ct) is { } refusal)
        {
            return refusal;
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        // One at a time in each Family, so that nobody gets the position, and with it the color, of somebody else.
        await db.Database.ExecuteSqlAsync($"""SELECT 1 FROM "Families" WHERE "Id" = {familyId} FOR UPDATE""", ct);
        var members = await db.Members.Where(m => m.FamilyId == familyId).ToListAsync(ct);
        var member = members.SingleOrDefault(m => m.Id == body.Id);
        if (member is null)
        {
            member = new Member
            {
                Id = body.Id!.Value,
                FamilyId = familyId,
                Name = name,
                Role = MemberRole.Member,
                Position = members.Max(m => m.Position) + 1,
            };
            db.Members.Add(member);
        }
        else
        {
            // An earlier attempt worked after all. The name may have been corrected before trying again.
            member.Name = name;
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return Results.Problem(statusCode: StatusCodes.Status409Conflict);
        }

        await transaction.CommitAsync(ct);
        return Results.Created(
            (string?)null, new VisibleMember { Id = member.Id, Name = member.Name, Position = member.Position });
    }

    private static async Task<IResult> RenameMember(
        Guid familyId, Guid memberId, RenameMemberBody body, ClaimsPrincipal principal, AppDbContext db,
        CancellationToken ct)
    {
        var name = body.Name?.Trim() ?? "";
        var errors = NameErrors(name);
        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        if (await RefuseUnlessOwner(familyId, principal, db, ct) is { } refusal)
        {
            return refusal;
        }

        var renamed = await db.Members
            .Where(m => m.FamilyId == familyId && m.Id == memberId)
            .ExecuteUpdateAsync(set => set.SetProperty(m => m.Name, name), ct);
        return renamed == 0 ? Results.Problem(statusCode: StatusCodes.Status404NotFound) : Results.NoContent();
    }

    private static Dictionary<string, string[]> NameErrors(string name) =>
        name.Length is 0 or > Member.MaxNameLength
            ? new() { ["name"] = [$"Must have 1 to {Member.MaxNameLength} characters."] }
            : [];

    private static async Task<IResult?> RefuseUnlessOwner(
        Guid familyId, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        var accountId = principal.FindAccountId()!.Value;
        var me = await db.Members.AsNoTracking()
            .SingleOrDefaultAsync(m => m.FamilyId == familyId && m.AccountId == accountId, ct);
        return me switch
        {
            // The same answer whether the Family belongs to somebody else or does not exist.
            null => Results.Problem(statusCode: StatusCodes.Status404NotFound),
            { Role: not MemberRole.Owner } => Results.Problem(statusCode: StatusCodes.Status403Forbidden),
            _ => null,
        };
    }
}
