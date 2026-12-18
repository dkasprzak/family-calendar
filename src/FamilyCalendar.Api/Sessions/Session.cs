namespace FamilyCalendar.Api.Sessions;

/// <summary>A logged-in device. Until consent is given it has a confirmed email but no Account.</summary>
public sealed class Session
{
    public Guid Id { get; init; } = Guid.CreateVersion7();

    public required byte[] TokenHash { get; init; }

    public required string Email { get; init; }

    public Guid? AccountId { get; init; }

    public required DateTimeOffset ExpiresAt { get; init; }
}
