using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FamilyCalendar.Api.Email;

namespace FamilyCalendar.Api.Tests.Infrastructure;

/// <summary>Talks to the API the way a browser does: JSON over HTTP with a cookie jar.</summary>
public sealed class TestDevice(TestApp app, HttpClient http)
{
    public HttpClient Http => http;

    public Task<HttpResponseMessage> Post(string url, object? body = null) =>
        http.PostAsJsonAsync(url, body ?? new { }, TestContext.Current.CancellationToken);

    public async Task<JsonElement> Me() =>
        await http.GetFromJsonAsync<JsonElement>("/api/me", TestContext.Current.CancellationToken);

    public async Task<string?> Status() => (await Me()).GetProperty("status").GetString();

    /// <summary>Asks for a login email and returns the request's id with the email that arrived.</summary>
    public async Task<(string LoginId, EmailMessage Email)> RequestLogin(string email)
    {
        var response = await Post("/api/login", new { email });
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        return (body.GetProperty("loginId").GetString()!, app.Emails.Sent[^1]);
    }

    public Task<HttpResponseMessage> EnterCode(string loginId, string code) =>
        Post("/api/login/code", new { loginId, code });

    public Task<HttpResponseMessage> OpenLink(string token) => Post("/api/login/link", new { token });

    public async Task LogIn(string email)
    {
        var (loginId, message) = await RequestLogin(email);
        Assert.Equal(HttpStatusCode.NoContent, (await EnterCode(loginId, message.Code())).StatusCode);
    }

    public async Task CreateAccount(string email)
    {
        await LogIn(email);
        var response = await Post("/api/account", new { isAtLeast16 = true, consentsToHealthData = true });
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }
}
