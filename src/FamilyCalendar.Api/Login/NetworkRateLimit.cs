using System.Threading.RateLimiting;

namespace FamilyCalendar.Api.Login;

/// <summary>Slows down guessing and mass mailing from one IP address, whatever emails it uses.</summary>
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
                http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = http.RequestServices.GetRequiredService<IConfiguration>()
                        .GetValue("Login:RequestsPerNetwork", DefaultRequests),
                    Window = Window,
                }));
        });
}
