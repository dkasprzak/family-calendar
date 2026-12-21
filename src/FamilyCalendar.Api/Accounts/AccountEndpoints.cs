using System.Security.Claims;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Families;
using FamilyCalendar.Api.Sessions;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FamilyCalendar.Api.Accounts;

public static class AccountEndpoints
{
    private sealed record CreateAccountBody(bool? IsAtLeast16, bool? ConsentsToHealthData);

    private sealed record ChooseTextSizeBody(TextSize? TextSize);

    /// <summary>What the person still has to do before they see the Calendar.</summary>
    private enum MeStatus
    {
        LoggedOut,
        ConsentNeeded,
        FamilyNeeded,
        Ready,
    }

    private sealed record Me(
        MeStatus Status,
        string? Email = null,
        DateTimeOffset? AgeConfirmedAt = null,
        DateTimeOffset? HealthDataConsentAt = null,
        TextSize? TextSize = null,
        IReadOnlyList<MyFamily>? Families = null);

    private sealed record MyFamily(Guid Id, string Name, MyMember Member, IReadOnlyList<VisibleMember> Members);

    private sealed record MyMember(Guid Id, string Name, MemberRole Role);

    public static void MapAccount(this RouteGroupBuilder api)
    {
        api.MapGet("/me", GetMe).AllowAnonymous();
        api.MapPost("/logout", LogOut).AllowAnonymous();
        api.MapPut("/account/text-size", ChooseTextSize);
    }

    /// <summary>The one thing a device can do with a confirmed email but no Account yet.</summary>
    public static void MapCreateAccount(this IEndpointRouteBuilder app) =>
        app.MapPost("/api/account", CreateAccount).RequireAuthorization(SessionPolicies.ConfirmedEmail);

    private static async Task<Me> GetMe(ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        if (principal.FindConfirmedEmail() is not { } email)
        {
            return new Me(MeStatus.LoggedOut);
        }

        if (principal.FindAccountId() is not { } accountId)
        {
            return new Me(MeStatus.ConsentNeeded, email);
        }

        var account = await db.Accounts.AsNoTracking().SingleAsync(a => a.Id == accountId, ct);
        var families = await db.Members
            .Where(m => m.AccountId == accountId)
            .OrderBy(m => m.Id)
            .Join(db.Families, m => m.FamilyId, f => f.Id,
                (m, f) => new MyFamily(
                    f.Id,
                    f.Name,
                    new MyMember(m.Id, m.Name, m.Role),
                    db.Members
                        .Where(other => other.FamilyId == f.Id)
                        .OrderBy(other => other.Position)
                        .Select(other => new VisibleMember(other.Id, other.Name, other.Position))
                        .ToList()))
            .ToListAsync(ct);

        return new Me(
            families.Count == 0 ? MeStatus.FamilyNeeded : MeStatus.Ready,
            account.Email,
            account.AgeConfirmedAt,
            account.HealthDataConsentAt,
            account.TextSize,
            families);
    }

    private static async Task<IResult> LogOut(SessionStore sessions, HttpContext http)
    {
        await sessions.EndAsync(http);
        return Results.NoContent();
    }

    private static async Task<IResult> ChooseTextSize(
        ChooseTextSizeBody body, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        if (body.TextSize is not { } textSize || !Enum.IsDefined(textSize))
        {
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["textSize"] = ["Required."] });
        }

        var accountId = principal.FindAccountId()!.Value;
        await db.Accounts.Where(a => a.Id == accountId)
            .ExecuteUpdateAsync(set => set.SetProperty(a => a.TextSize, textSize), ct);
        return Results.NoContent();
    }

    private static async Task<IResult> CreateAccount(
        CreateAccountBody body, ClaimsPrincipal principal, AppDbContext db, SessionStore sessions, TimeProvider clock,
        CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        if (body.IsAtLeast16 is not true)
        {
            errors["isAtLeast16"] = ["Required."];
        }

        if (body.ConsentsToHealthData is not true)
        {
            errors["consentsToHealthData"] = ["Required."];
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var email = principal.FindConfirmedEmail()!;
        if (!await db.Accounts.AnyAsync(a => a.Email == email, ct))
        {
            var now = clock.GetUtcNow();
            db.Accounts.Add(new Account { Email = email, AgeConfirmedAt = now, HealthDataConsentAt = now });
            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException e) when (e.InnerException is PostgresException
                { SqlState: PostgresErrorCodes.UniqueViolation })
            {
                // Another device of the same person was first; both now belong to that Account.
            }
        }

        await sessions.AttachAccountAsync(email, ct);
        return Results.NoContent();
    }
}
