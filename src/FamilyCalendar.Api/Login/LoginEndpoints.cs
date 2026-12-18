using FamilyCalendar.Api.Accounts;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Email;
using FamilyCalendar.Api.Sessions;

namespace FamilyCalendar.Api.Login;

public static class LoginEndpoints
{
    private sealed record RequestLoginBody(string? Email);

    private sealed record EnterCodeBody(Guid LoginId, string? Code);

    private sealed record OpenLinkBody(string? Token);

    public static void MapLogin(this RouteGroupBuilder api)
    {
        var login = api.MapGroup("/login").AllowAnonymous().RequireRateLimiting(NetworkRateLimit.Policy);
        login.MapPost("", RequestLogin);
        login.MapPost("/code", EnterCode);
        login.MapPost("/link", OpenLink);
    }

    private static async Task<IResult> RequestLogin(RequestLoginBody body, LoginService logins, CancellationToken ct)
    {
        if (EmailAddress.Normalize(body.Email) is not { } email)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Not an email address."] });
        }

        try
        {
            return await logins.SendAsync(email, ct) is { } loginId
                ? Results.Accepted(value: new { loginId })
                : Results.Problem(statusCode: StatusCodes.Status429TooManyRequests);
        }
        catch (EmailNotSentException)
        {
            return Results.Problem(statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }

    private static async Task<IResult> EnterCode(
        EnterCodeBody body, LoginService logins, SessionStore sessions, AppDbContext db, HttpContext http)
    {
        // Together, so that a failure in between does not use up the code without logging in.
        await using var transaction = await db.Database.BeginTransactionAsync(http.RequestAborted);
        var (outcome, email) = await logins.EnterCodeAsync(body.LoginId, body.Code ?? "", http.RequestAborted);
        if (outcome is CodeOutcome.Confirmed)
        {
            await sessions.StartAsync(http, email!);
        }

        // A wrong code must be saved too: it counts as an attempt.
        await transaction.CommitAsync(http.RequestAborted);
        return outcome switch
        {
            CodeOutcome.Confirmed => Results.NoContent(),
            CodeOutcome.WrongCode => Results.Problem(statusCode: StatusCodes.Status400BadRequest),
            _ => Results.Problem(statusCode: StatusCodes.Status410Gone),
        };
    }

    private static async Task<IResult> OpenLink(
        OpenLinkBody body, LoginService logins, SessionStore sessions, AppDbContext db, HttpContext http)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(http.RequestAborted);
        if (await logins.OpenLinkAsync(body.Token ?? "", http.RequestAborted) is not { } email)
        {
            return Results.Problem(statusCode: StatusCodes.Status410Gone);
        }

        await sessions.StartAsync(http, email);
        await transaction.CommitAsync(http.RequestAborted);
        return Results.NoContent();
    }
}
