using System.Security.Cryptography;
using System.Text;

namespace FamilyCalendar.Api;

/// <summary>Random tokens given to people, of which the database keeps only hashes.</summary>
public static class Secrets
{
    /// <summary>256 random bits, safe to put in a URL or a cookie.</summary>
    public static string NewToken() => Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));

    public static string NewSixDigitCode() => RandomNumberGenerator.GetInt32(1_000_000).ToString("D6");

    public static byte[] Hash(string secret) => SHA256.HashData(Encoding.UTF8.GetBytes(secret));
}
