using System.Net;
using System.Net.Sockets;
using System.Threading.RateLimiting;

namespace FamilyCalendar.Api.Login;

/// <summary>Slows down guessing and mass mailing from one network, whatever emails it uses.</summary>
public static class NetworkRateLimit
{
    public const string Policy = "login-per-network";

    /// <summary>Generous, because a whole family or a mobile operator may share one address.</summary>
    private const int DefaultRequests = 60;

    private static readonly TimeSpan Window = TimeSpan.FromMinutes(10);

    public static void AddNetworkRateLimit(this IServiceCollection services) =>
        services.AddRateLimiter(limiter =>
        {
            limiter.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            limiter.AddPolicy(Policy, http => RateLimitPartition.GetFixedWindowLimiter(
                NetworkOf(http.Connection.RemoteIpAddress),
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = http.RequestServices.GetRequiredService<IConfiguration>()
                        .GetValue("Login:RequestsPerNetwork", DefaultRequests),
                    Window = Window,
                }));
        });

    /// <summary>An IPv4 address, or the /64 that one IPv6 subscriber can pick addresses from freely.</summary>
    private static string NetworkOf(IPAddress? address) => address switch
    {
        null => "unknown",
        { IsIPv4MappedToIPv6: true } => address.MapToIPv4().ToString(),
        { AddressFamily: AddressFamily.InterNetworkV6 } => Convert.ToHexString(address.GetAddressBytes().AsSpan(0, 8)),
        _ => address.ToString(),
    };
}
