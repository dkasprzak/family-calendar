namespace FamilyCalendar.Api;

/// <summary>Serves the built frontend from wwwroot, so that the app and its API share one address.</summary>
public static class WebApp
{
    public static void UseWebAppFiles(this WebApplication app) =>
        app.UseStaticFiles(new StaticFileOptions
        {
            // Vite puts a content hash in the name of everything under /assets.
            OnPrepareResponse = file => file.Context.Response.Headers.CacheControl =
                file.Context.Request.Path.StartsWithSegments("/assets")
                    ? "public, max-age=31536000, immutable"
                    : "no-cache",
        });

    public static void MapWebApp(this WebApplication app)
    {
        app.Map("/api/{**rest}", () => Results.NotFound());
        app.MapFallbackToFile("index.html", new StaticFileOptions
        {
            OnPrepareResponse = file => file.Context.Response.Headers.CacheControl = "no-cache",
        });
    }
}
