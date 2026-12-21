using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FamilyCalendar.Api.Email;

namespace FamilyCalendar.Api.Tests.Infrastructure;

/// <summary>Talks to the API the way a browser does: JSON over HTTP with a cookie jar.</summary>
public sealed class TestDevice(TestApp app, HttpClient http)
{
    public Task<HttpResponseMessage> Post(string url, object? body = null) =>
        http.PostAsJsonAsync(url, body ?? new { }, TestContext.Current.CancellationToken);

    public Task<HttpResponseMessage> Put(string url, object body) =>
        http.PutAsJsonAsync(url, body, TestContext.Current.CancellationToken);

    public Task<HttpResponseMessage> Get(string url) => http.GetAsync(url, TestContext.Current.CancellationToken);

    public Task<HttpResponseMessage> Delete(string url) => http.DeleteAsync(url, TestContext.Current.CancellationToken);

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

    /// <summary>A new person with a Family of their own; returns the Family's id.</summary>
    public async Task<Guid> CreateFamily(string email, string name = "Nowakowie")
    {
        await CreateAccount(email);
        var id = Guid.NewGuid();
        var response = await Post("/api/families", new { id, name, memberName = "Ja" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return id;
    }

    /// <summary>Adds a Member without an Account; returns their id.</summary>
    public async Task<Guid> AddMember(Guid familyId, string name)
    {
        var id = Guid.NewGuid();
        var response = await Post($"/api/families/{familyId}/members", new { id, name });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return id;
    }

    /// <summary>Makes an Owner's Invite for a Member; returns the token from its link, which travels in the fragment.</summary>
    public async Task<string> Invite(Guid familyId, Guid memberId)
    {
        var response = await Post($"/api/families/{familyId}/members/{memberId}/invites");
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        var link = new Uri(body.GetProperty("link").GetString()!);
        Assert.Equal("/invite", link.AbsolutePath);
        return link.Fragment.TrimStart('#');
    }

    public Task<HttpResponseMessage> OpenInvite(string token) => Post("/api/invites/open", new { token });

    public Task<HttpResponseMessage> AcceptInvite(string token) => Post("/api/invites/accept", new { token });

    public async Task<IReadOnlyList<string?>> MemberNames() => await OfMembers("name");

    public async Task<IReadOnlyList<string?>> MemberColors() => await OfMembers("color");

    private async Task<IReadOnlyList<string?>> OfMembers(string property)
    {
        var family = Assert.Single((await Me()).GetProperty("families").EnumerateArray());
        return [.. family.GetProperty("members").EnumerateArray().Select(m => m.GetProperty(property).GetString())];
    }

    public async Task<IReadOnlyList<JsonElement>> Events(string query = "")
    {
        var response = await Get($"/api/events{query}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        return [.. body.EnumerateArray()];
    }

    public async Task<IReadOnlyList<string?>> EventTitles(string query = "") =>
        [.. (await Events(query)).Select(e => e.GetProperty("title").GetString())];
}
