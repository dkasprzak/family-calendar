namespace FamilyCalendar.Api.Accounts;

/// <summary>Exists only once its person has confirmed their age and given consent.</summary>
public sealed class Account
{
    public Guid Id { get; init; } = Guid.CreateVersion7();

    /// <summary>Confirmed and normalized; see <see cref="EmailAddress"/>.</summary>
    public required string Email { get; init; }

    /// <summary>When the person declared that they are at least 16.</summary>
    public required DateTimeOffset AgeConfirmedAt { get; init; }

    /// <summary>When the person agreed to the processing of health data.</summary>
    public required DateTimeOffset HealthDataConsentAt { get; init; }

    /// <summary>Chosen once for every device the person logs in on.</summary>
    public TextSize TextSize { get; set; } = TextSize.Standard;
}
