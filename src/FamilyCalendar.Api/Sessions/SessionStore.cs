using FamilyCalendar.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FamilyCalendar.Api.Sessions;

/// <summary>Starts, recognizes and ends logged-in devices. The cookie holds a token, the database its hash.</summary>
public sealed class SessionStore(AppDbContext db, TimeProvider clock)
{
    /// <summary>How long a device stays logged in after it was last used.</summary>
    private static readonly TimeSpan Lifetime = TimeSpan.FromDays(180);

    /// <summary>Without consent there is no reason to keep the email any longer.</summary>
    private static readonly TimeSpan LifetimeWithoutAccount = TimeSpan.FromHours(1);

    private static readonly TimeSpan RenewAfter = TimeSpan.FromDays(1);

    /// <summary>Logs this device in as the person who has just confirmed the email.</summary>
    public async Task StartAsync(HttpContext http, string email)
    {
        var ct = http.RequestAborted;
        var now = clock.GetUtcNow();
        await db.Sessions.Where(s => s.ExpiresAt <= now).ExecuteDeleteAsync(ct);
        await DeleteCurrentAsync(http);

        var accountId = await db.Accounts.Where(a => a.Email == email)
            .Select(a => (Guid?)a.Id)
            .SingleOrDefaultAsync(ct);
        var token = Secrets.NewToken();
        db.Sessions.Add(new Session
        {
            TokenHash = Secrets.Hash(token),
            Email = email,
            AccountId = accountId,
            ExpiresAt = now + (accountId is null ? LifetimeWithoutAccount : Lifetime),
        });
        await db.SaveChangesAsync(ct);
        SessionCookie.Set(http, token, now + Lifetime);
    }

    /// <summary>The session this device is logged in with, prolonged because it is in use.</summary>
    public async Task<Session?> FindCurrentAsync(HttpContext http)
    {
        if (!http.Request.Cookies.TryGetValue(SessionCookie.Name, out var token))
        {
            return null;
        }

        var ct = http.RequestAborted;
        var now = clock.GetUtcNow();
        var tokenHash = Secrets.Hash(token);
        var session = await db.Sessions.AsNoTracking()
            .SingleOrDefaultAsync(s => s.TokenHash == tokenHash && s.ExpiresAt > now, ct);

        if (session?.AccountId is not null && session.ExpiresAt < now + Lifetime - RenewAfter)
        {
            await db.Sessions.Where(s => s.Id == session.Id)
                .ExecuteUpdateAsync(set => set.SetProperty(s => s.ExpiresAt, now + Lifetime), ct);
            SessionCookie.Set(http, token, now + Lifetime);
        }

        return session;
    }

    /// <summary>Lets every device that confirmed this email into its new Account.</summary>
    public async Task AttachAccountAsync(string email, CancellationToken ct)
    {
        var accountId = await db.Accounts.Where(a => a.Email == email).Select(a => a.Id).SingleAsync(ct);
        var expiresAt = clock.GetUtcNow() + Lifetime;
        await db.Sessions.Where(s => s.Email == email && s.AccountId == null)
            .ExecuteUpdateAsync(
                set => set.SetProperty(s => s.AccountId, accountId).SetProperty(s => s.ExpiresAt, expiresAt), ct);
    }

    public async Task<IResult> EndAsync(HttpContext http)
    {
        await DeleteCurrentAsync(http);
        SessionCookie.Delete(http);
        return Results.NoContent();
    }

    private async Task DeleteCurrentAsync(HttpContext http)
    {
        if (http.Request.Cookies.TryGetValue(SessionCookie.Name, out var token))
        {
            var tokenHash = Secrets.Hash(token);
            await db.Sessions.Where(s => s.TokenHash == tokenHash).ExecuteDeleteAsync(http.RequestAborted);
        }
    }
}
