using System.Security.Claims;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Sessions;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FamilyCalendar.Api.Families;

public static class FamilyEndpoints
{
    /// <param name="Id">Chosen by the app, so that repeating a request whose answer got lost is harmless.</param>
    private sealed record CreateFamilyBody(Guid? Id, string? Name, string? MemberName);

    public static void MapFamilies(this RouteGroupBuilder api) => api.MapPost("/families", CreateFamily);

    private static async Task<IResult> CreateFamily(
        CreateFamilyBody body, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        var name = body.Name?.Trim() ?? "";
        var memberName = body.MemberName?.Trim() ?? "";
        var errors = new Dictionary<string, string[]>();
        if (body.Id is null || body.Id == Guid.Empty)
        {
            errors["id"] = ["Required."];
        }

        if (name.Length is 0 or > Family.MaxNameLength)
        {
            errors["name"] = [$"Must have 1 to {Family.MaxNameLength} characters."];
        }

        if (memberName.Length is 0 or > Member.MaxNameLength)
        {
            errors["memberName"] = [$"Must have 1 to {Member.MaxNameLength} characters."];
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var accountId = principal.FindAccountId()!.Value;
        var family = new Family { Id = body.Id!.Value, Name = name };
        db.Families.Add(family);
        db.Members.Add(new Member
        {
            FamilyId = family.Id,
            AccountId = accountId,
            Name = memberName,
            Role = MemberRole.Owner,
            Position = 0,
        });
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            if (!await db.Members.AnyAsync(m => m.FamilyId == family.Id && m.AccountId == accountId, ct))
            {
                return Results.Problem(statusCode: StatusCodes.Status409Conflict);
            }
        }

        return Results.Created((string?)null, new { family.Id });
    }
}
