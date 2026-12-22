using System.Security.Claims;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Login;
using FamilyCalendar.Api.Sessions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;

namespace FamilyCalendar.Api.Families;

public enum InviteState
{
    Valid,
    Expired,
    Used,
    Revoked,
}

public static class InviteEndpoints
{
    private sealed record TokenBody(string? Token);

    /// <summary>A Member without an Account; <paramref name="ActiveUntil"/> is null while no link of theirs works.</summary>
    private sealed record InviteStatus(Guid MemberId, DateTimeOffset? ActiveUntil);

    /// <summary>What the person holding the link may learn: enough to tell whether it is meant for them.</summary>
    /// <param name="InvitedBy">The current name of the Owner who made it, whom to ask for a new one.</param>
    private sealed record InviteView(InviteState State, string FamilyName, string MemberName, string InvitedBy);

    public static void MapInvites(this RouteGroupBuilder api)
    {
        api.MapGet("/families/{familyId:guid}/invites", ListInviteStatuses);

        var member = api.MapGroup("/families/{familyId:guid}/members/{memberId:guid}/invites");
        member.MapPost("", CreateInvite);
        member.MapDelete("", RevokeInvite);

        var invites = api.MapGroup("/invites").RequireRateLimiting(NetworkRateLimit.Policy);
        invites.MapPost("/open", OpenInvite).AllowAnonymous();
        invites.MapPost("/accept", AcceptInvite);
    }

    private static async Task<IResult> ListInviteStatuses(
        Guid familyId, ClaimsPrincipal principal, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if ((await Owners.FindAsync(familyId, principal, db, ct)).Refusal is { } refusal)
        {
            return refusal;
        }

        var isActive = Invite.IsActive(clock.GetUtcNow());
        var statuses = await db.Members
            .Where(m => m.FamilyId == familyId && m.AccountId == null)
            .OrderBy(m => m.Position)
            .Select(m => new InviteStatus(
                m.Id,
                db.Invites
                    .Where(i => i.MemberId == m.Id)
                    .Where(isActive)
                    .Select(i => (DateTimeOffset?)i.ExpiresAt)
                    .SingleOrDefault()))
            .ToListAsync(ct);
        return Results.Ok(statuses);
    }

    private static async Task<IResult> CreateInvite(
        Guid familyId, Guid memberId, ClaimsPrincipal principal, AppDbContext db, TimeProvider clock,
        IOptions<AppOptions> app, CancellationToken ct)
    {
        var asked = await Owners.FindAsync(familyId, principal, db, ct);
        if (!asked.IsOwner)
        {
            return asked.Refusal;
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        // One at a time for each Member, so that only the newest of their links works.
        var member = await LockMemberAsync(db, familyId, memberId, ct);
        if (member is null)
        {
            return Results.Problem(statusCode: StatusCodes.Status404NotFound);
        }

        if (member.AccountId is not null)
        {
            return Results.Problem(statusCode: StatusCodes.Status409Conflict);
        }

        var now = clock.GetUtcNow();
        await Revoke(db, familyId, memberId, now, ct);
        var token = Secrets.NewToken();
        var invite = new Invite
        {
            FamilyId = familyId,
            MemberId = memberId,
            InvitedById = asked.Owner.Id,
            TokenHash = Secrets.Hash(token),
            CreatedAt = now,
            ExpiresAt = now + Invite.Lifetime,
        };
        db.Invites.Add(invite);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        // The token is in the fragment, which browsers never send, so it stays out of server logs.
        var link = $"{app.Value.PublicUrl.TrimEnd('/')}/invite#{token}";
        return Results.Created((string?)null, new { link, invite.ExpiresAt });
    }

    private static async Task<IResult> RevokeInvite(
        Guid familyId, Guid memberId, ClaimsPrincipal principal, AppDbContext db, TimeProvider clock,
        CancellationToken ct)
    {
        if ((await Owners.FindAsync(familyId, principal, db, ct)).Refusal is { } refusal)
        {
            return refusal;
        }

        // Revoking what is no longer there is no error: the link does not work either way.
        await Revoke(db, familyId, memberId, clock.GetUtcNow(), ct);
        return Results.NoContent();
    }

    /// <summary>
    /// Not <see cref="Invite.IsActive"/>: an expired link is revoked as well, so that it reads as revoked from then on,
    /// and whoever holds it learns that it was taken back rather than that it ran out.
    /// </summary>
    private static Task<int> Revoke(AppDbContext db, Guid familyId, Guid memberId, DateTimeOffset now, CancellationToken ct) =>
        db.Invites
            .Where(i => i.FamilyId == familyId && i.MemberId == memberId && i.UsedAt == null && i.RevokedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(i => i.RevokedAt, now), ct);

    private static async Task<IResult> OpenInvite(
        TokenBody body, AppDbContext db, TimeProvider clock, CancellationToken ct) =>
        await FindAsync(body.Token, db, clock, ct) is var (_, view)
            ? Results.Ok(view)
            : Results.Problem(statusCode: StatusCodes.Status404NotFound);

    private static async Task<IResult> AcceptInvite(
        TokenBody body, ClaimsPrincipal principal, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await FindAsync(body.Token, db, clock, ct) is not var (invite, view))
        {
            return Results.Problem(statusCode: StatusCodes.Status404NotFound);
        }

        var accountId = principal.FindAccountId()!.Value;
        if (await AnswerIfInFamilyAsync() is { } answer)
        {
            return answer;
        }

        if (view.State is not InviteState.Valid)
        {
            return Results.Json(view, statusCode: StatusCodes.Status410Gone);
        }

        var now = clock.GetUtcNow();
        await using (var transaction = await db.Database.BeginTransactionAsync(ct))
        {
            await LockMemberAsync(db, invite.FamilyId, invite.MemberId, ct);
            // Each step changes nothing unless the Invite and its Member are still free, so of two at once only one wins.
            var used = await db.Invites
                .Where(i => i.Id == invite.Id)
                .Where(Invite.IsActive(now))
                .ExecuteUpdateAsync(set => set.SetProperty(i => i.UsedAt, now), ct);
            try
            {
                var attached = used == 0 ? 0 : await db.Members
                    .Where(m => m.FamilyId == invite.FamilyId && m.Id == invite.MemberId && m.AccountId == null)
                    .ExecuteUpdateAsync(set => set.SetProperty(m => m.AccountId, accountId), ct);
                if (attached == 1)
                {
                    await transaction.CommitAsync(ct);
                    return Results.NoContent();
                }
            }
            catch (PostgresException e) when (e.SqlState == PostgresErrorCodes.UniqueViolation)
            {
                // The same person joined this Family some other way at the same moment; the check below says so.
            }

            // Nothing of it may stay, and the failed statement left the transaction unable to do anything else.
            await transaction.RollbackAsync(ct);
        }

        return await AnswerIfInFamilyAsync()
            ?? Results.Json(view with { State = InviteState.Used }, statusCode: StatusCodes.Status410Gone);

        async Task<IResult?> AnswerIfInFamilyAsync()
        {
            var memberId = await db.Members
                .Where(m => m.FamilyId == invite.FamilyId && m.AccountId == accountId)
                .Select(m => (Guid?)m.Id)
                .SingleOrDefaultAsync(ct);
            return memberId switch
            {
                null => null,
                // Joined by this very Invite already, perhaps by a request whose answer got lost.
                _ when memberId == invite.MemberId => Results.NoContent(),
                // Using it would make a second of the same person; it stays for whom it was meant.
                _ => Results.Json(view, statusCode: StatusCodes.Status409Conflict),
            };
        }
    }

    /// <summary>
    /// Holds the Member until the transaction ends. Making and accepting a link both take it before touching Invites,
    /// so that the two never wait for each other in a circle.
    /// </summary>
    private static Task<Member?> LockMemberAsync(AppDbContext db, Guid familyId, Guid memberId, CancellationToken ct) =>
        db.Members
            .FromSql($"""SELECT * FROM "Members" WHERE "FamilyId" = {familyId} AND "Id" = {memberId} FOR UPDATE""")
            .AsNoTracking()
            .SingleOrDefaultAsync(ct);

    private static async Task<(Invite Invite, InviteView View)?> FindAsync(
        string? token, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var hash = Secrets.Hash(token ?? "");
        var found = await db.Invites.AsNoTracking()
            .Where(i => i.TokenHash == hash)
            .Select(i => new
            {
                Invite = i,
                FamilyName = db.Families.Single(f => f.Id == i.FamilyId).Name,
                Member = db.Members.Single(m => m.Id == i.MemberId),
                InvitedBy = db.Members.Single(m => m.Id == i.InvitedById).Name,
            })
            .SingleOrDefaultAsync(ct);
        if (found is null)
        {
            return null;
        }

        var state = found switch
        {
            { Invite.UsedAt: not null } or { Member.AccountId: not null } => InviteState.Used,
            { Invite.RevokedAt: not null } => InviteState.Revoked,
            _ when found.Invite.ExpiresAt <= clock.GetUtcNow() => InviteState.Expired,
            _ => InviteState.Valid,
        };
        return (found.Invite, new InviteView(state, found.FamilyName, found.Member.Name, found.InvitedBy));
    }
}
