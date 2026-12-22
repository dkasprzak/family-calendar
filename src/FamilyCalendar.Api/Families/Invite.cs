using System.Linq.Expressions;

namespace FamilyCalendar.Api.Families;

/// <summary>A one-off, expiring chance to attach an Account to one Member who has none yet.</summary>
public sealed class Invite
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);

    public Guid Id { get; init; } = Guid.CreateVersion7();

    public required Guid FamilyId { get; init; }

    /// <summary>Who joins by it.</summary>
    public required Guid MemberId { get; init; }

    /// <summary>The Owner who made it, and whom to ask for a new one.</summary>
    public required Guid InvitedById { get; init; }

    /// <summary>Of the token in the link; the token itself is shown once, to the Owner who made it.</summary>
    public required byte[] TokenHash { get; init; }

    public required DateTimeOffset CreatedAt { get; init; }

    public required DateTimeOffset ExpiresAt { get; init; }

    public DateTimeOffset? UsedAt { get; set; }

    public DateTimeOffset? RevokedAt { get; set; }

    /// <summary>
    /// Whether its link still works: nobody used it, nobody revoked it and it has not expired. An expression, so that
    /// the database checks it.
    /// </summary>
    public static Expression<Func<Invite, bool>> IsActive(DateTimeOffset now) =>
        i => i.UsedAt == null && i.RevokedAt == null && i.ExpiresAt > now;
}
