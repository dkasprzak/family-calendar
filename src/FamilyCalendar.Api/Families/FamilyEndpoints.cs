using System.Security.Claims;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Sessions;

namespace FamilyCalendar.Api.Families;

public static class FamilyEndpoints
{
    private sealed record CreateFamilyBody(string? Name, string? MemberName);

    public static void MapFamilies(this RouteGroupBuilder api) => api.MapPost("/families", CreateFamily);

    private static async Task<IResult> CreateFamily(
        CreateFamilyBody body, ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        var name = body.Name?.Trim() ?? "";
        var memberName = body.MemberName?.Trim() ?? "";
        var errors = new Dictionary<string, string[]>();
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

        var family = new Family { Name = name };
        db.Families.Add(family);
        db.Members.Add(new Member
        {
            FamilyId = family.Id,
            AccountId = user.FindAccountId(),
            Name = memberName,
            Role = MemberRole.Owner,
        });
        await db.SaveChangesAsync(ct);
        return Results.Created((string?)null, new { family.Id });
    }
}
