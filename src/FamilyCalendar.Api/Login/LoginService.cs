using System.Security.Cryptography;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Email;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace FamilyCalendar.Api.Login;

public enum CodeOutcome
{
    Confirmed,
    WrongCode,

    /// <summary>Used, expired, out of attempts or never issued; only a new email helps.</summary>
    NoLongerValid,
}

/// <summary>Proves that somebody can read the mail sent to an address. Knows nothing about Accounts.</summary>
public sealed class LoginService(AppDbContext db, IEmailSender emails, TimeProvider clock, IOptions<AppOptions> app)
{
    private const int MaxCodeAttempts = 5;
    private const int MaxEmailsPerWindow = 5;
    private static readonly TimeSpan EmailWindow = TimeSpan.FromHours(1);
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(10);

    /// <returns>The id to enter the code with, or null if the address has had too many emails lately.</returns>
    /// <exception cref="EmailNotSentException" />
    public async Task<Guid?> SendAsync(string email, CancellationToken ct)
    {
        var id = Guid.NewGuid();
        var code = Secrets.NewSixDigitCode();
        var linkToken = Secrets.NewToken();

        if (!await TryRecordAsync(id, email, code, linkToken, ct))
        {
            return null;
        }

        try
        {
            await emails.SendAsync(LoginEmail(email, code, linkToken), ct);
        }
        catch
        {
            // An email that never left must not count towards the limit, even when the request was aborted.
            await db.LoginRequests.Where(l => l.Id == id).ExecuteDeleteAsync(CancellationToken.None);
            throw;
        }

        return id;
    }

    public async Task<(CodeOutcome Outcome, string? Email)> EnterCodeAsync(Guid id, string code, CancellationToken ct)
    {
        // Counting the attempt before looking at the code keeps parallel guesses within the limit.
        var counted = await Usable().Where(l => l.Id == id && l.CodeAttempts < MaxCodeAttempts)
            .ExecuteUpdateAsync(set => set.SetProperty(l => l.CodeAttempts, l => l.CodeAttempts + 1), ct);
        if (counted == 0)
        {
            return (CodeOutcome.NoLongerValid, null);
        }

        var request = await db.LoginRequests.AsNoTracking().SingleOrDefaultAsync(l => l.Id == id, ct);
        if (request is null)
        {
            return (CodeOutcome.NoLongerValid, null);
        }

        if (!CryptographicOperations.FixedTimeEquals(request.CodeHash, HashCode(id, code)))
        {
            var isLastAttempt = request.CodeAttempts >= MaxCodeAttempts;
            return (isLastAttempt ? CodeOutcome.NoLongerValid : CodeOutcome.WrongCode, null);
        }

        return await TryUseAsync(id, ct)
            ? (CodeOutcome.Confirmed, request.Email)
            : (CodeOutcome.NoLongerValid, null);
    }

    /// <returns>The confirmed email, or null if the link is no longer valid.</returns>
    public async Task<string?> OpenLinkAsync(string token, CancellationToken ct)
    {
        var hash = Secrets.Hash(token);
        var request = await Usable().AsNoTracking().SingleOrDefaultAsync(l => l.LinkTokenHash == hash, ct);
        return request is not null && await TryUseAsync(request.Id, ct) ? request.Email : null;
    }

    private IQueryable<LoginRequest> Usable()
    {
        var now = clock.GetUtcNow();
        return db.LoginRequests.Where(l => l.UsedAt == null && l.ExpiresAt > now);
    }

    private async Task<bool> TryUseAsync(Guid id, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        return await Usable().Where(l => l.Id == id)
            .ExecuteUpdateAsync(set => set.SetProperty(l => l.UsedAt, now), ct) == 1;
    }

    private async Task<bool> TryRecordAsync(Guid id, string email, string code, string linkToken, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var windowStart = now - EmailWindow;

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        // Requests for one address wait for each other, so they cannot slip past the limit together.
        await db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock(hashtextextended({email}, 0))", ct);
        await db.LoginRequests.Where(l => l.CreatedAt <= windowStart).ExecuteDeleteAsync(ct);

        if (await db.LoginRequests.CountAsync(l => l.Email == email, ct) >= MaxEmailsPerWindow)
        {
            return false;
        }

        db.LoginRequests.Add(new LoginRequest
        {
            Id = id,
            Email = email,
            CodeHash = HashCode(id, code),
            LinkTokenHash = Secrets.Hash(linkToken),
            CreatedAt = now,
            ExpiresAt = now + Lifetime,
        });
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return true;
    }

    private EmailMessage LoginEmail(string to, string code, string linkToken)
    {
        // The token is in the fragment, which browsers never send, so it stays out of server logs.
        var link = $"{app.Value.PublicUrl.TrimEnd('/')}/login/link#{linkToken}";
        return new EmailMessage(
            to,
            $"{code} to Twój kod do kalendarza",
            $"""
            Twój kod logowania: {code}

            Wpisz go w aplikacji albo otwórz ten link:
            {link}

            Kod i link działają przez 10 minut i tylko raz.
            Jeśli to nie Ty się logujesz, nic nie rób.
            """);
    }

    private static byte[] HashCode(Guid id, string code) => Secrets.Hash($"{id}:{code}");
}
