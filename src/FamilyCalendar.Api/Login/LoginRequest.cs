namespace FamilyCalendar.Api.Login;

/// <summary>One login email: its code and its link open the same door, once.</summary>
public sealed class LoginRequest
{
    /// <summary>Known only to the device that asked, so nobody else can use up its attempts.</summary>
    public required Guid Id { get; init; }

    public required string Email { get; init; }

    public required byte[] CodeHash { get; init; }

    public required byte[] LinkTokenHash { get; init; }

    public required DateTimeOffset CreatedAt { get; init; }

    public required DateTimeOffset ExpiresAt { get; init; }

    public int CodeAttempts { get; set; }

    public DateTimeOffset? UsedAt { get; set; }
}
