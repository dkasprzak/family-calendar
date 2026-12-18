namespace FamilyCalendar.Api.Sessions;

public static class SessionPolicies
{
    /// <summary>Weaker than the default policy, which requires an Account.</summary>
    public const string ConfirmedEmail = "confirmed-email";
}
