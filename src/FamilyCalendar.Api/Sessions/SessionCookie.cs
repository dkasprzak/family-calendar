namespace FamilyCalendar.Api.Sessions;

public static class SessionCookie
{
    public const string Name = "session";

    /// <summary>The cookie has an expiry date so that it survives closing the app; the server decides when it stops working.</summary>
    public static void Set(HttpContext http, string token, DateTimeOffset expiresAt)
    {
        var options = Options(http);
        options.Expires = expiresAt;
        http.Response.Cookies.Append(Name, token, options);
    }

    public static void Delete(HttpContext http) => http.Response.Cookies.Delete(Name, Options(http));

    /// <summary>Secure everywhere but in development, where a phone on the home network opens the app over http.</summary>
    private static CookieOptions Options(HttpContext http) => new()
    {
        HttpOnly = true,
        SameSite = SameSiteMode.Lax,
        Secure = !http.RequestServices.GetRequiredService<IHostEnvironment>().IsDevelopment(),
        Path = "/",
    };
}
