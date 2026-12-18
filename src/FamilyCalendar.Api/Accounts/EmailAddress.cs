using System.Net.Mail;

namespace FamilyCalendar.Api.Accounts;

public static class EmailAddress
{
    public const int MaxLength = 254;

    /// <summary>The one spelling of an address that identifies an Account, or null if it is not an address.</summary>
    public static string? Normalize(string? input)
    {
        var email = input?.Trim().ToLowerInvariant();
        return email is { Length: > 0 and <= MaxLength }
            && email.All(c => char.IsAscii(c) && !char.IsControl(c) && c != ' ')
            && MailAddress.TryCreate(email, out var parsed)
            && parsed.Address == email
            && parsed.Host.Contains('.')
            ? email
            : null;
    }
}
