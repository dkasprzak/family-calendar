using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FamilyCalendar.Api.Email;
using FamilyCalendar.Api.Tests.Infrastructure;

namespace FamilyCalendar.Api.Tests;

public sealed class LoginTests(PostgresServer postgres)
{
    [Fact]
    public async Task Nobody_is_logged_in_at_first()
    {
        await using var app = new TestApp(postgres);

        Assert.Equal("loggedOut", await app.NewDevice().Status());
    }

    [Fact]
    public async Task The_code_from_the_email_logs_in()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();

        var (loginId, email) = await device.RequestLogin("Krysia@Example.com ");
        var response = await device.EnterCode(loginId, email.Code());

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal("krysia@example.com", email.To);
        var me = await device.Me();
        Assert.Equal("consentNeeded", me.GetProperty("status").GetString());
        Assert.Equal("krysia@example.com", me.GetProperty("email").GetString());
    }

    [Fact]
    public async Task The_link_from_the_email_logs_in()
    {
        await using var app = new TestApp(postgres);
        var (_, email) = await app.NewDevice().RequestLogin("krysia@example.com");
        var browser = app.NewDevice();

        var response = await browser.OpenLink(email.LinkToken());

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal("krysia@example.com", (await browser.Me()).GetProperty("email").GetString());
    }

    [Fact]
    public async Task Using_the_code_uses_up_both_the_code_and_the_link()
    {
        await using var app = new TestApp(postgres);
        var (loginId, email) = await app.NewDevice().RequestLogin("krysia@example.com");
        await app.NewDevice().EnterCode(loginId, email.Code());

        Assert.Equal(HttpStatusCode.Gone, (await app.NewDevice().EnterCode(loginId, email.Code())).StatusCode);
        Assert.Equal(HttpStatusCode.Gone, (await app.NewDevice().OpenLink(email.LinkToken())).StatusCode);
    }

    [Fact]
    public async Task Using_the_link_uses_up_both_the_link_and_the_code()
    {
        await using var app = new TestApp(postgres);
        var (loginId, email) = await app.NewDevice().RequestLogin("krysia@example.com");
        await app.NewDevice().OpenLink(email.LinkToken());

        Assert.Equal(HttpStatusCode.Gone, (await app.NewDevice().OpenLink(email.LinkToken())).StatusCode);
        Assert.Equal(HttpStatusCode.Gone, (await app.NewDevice().EnterCode(loginId, email.Code())).StatusCode);
    }

    [Fact]
    public async Task A_code_entered_many_times_at_once_logs_in_only_once()
    {
        await using var app = new TestApp(postgres);
        var (loginId, email) = await app.NewDevice().RequestLogin("krysia@example.com");

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(_ => app.NewDevice().EnterCode(loginId, email.Code())));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task The_code_and_the_link_stop_working_after_ten_minutes()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var (loginId, email) = await device.RequestLogin("krysia@example.com");

        app.Clock.Advance(TimeSpan.FromMinutes(10));

        Assert.Equal(HttpStatusCode.Gone, (await device.EnterCode(loginId, email.Code())).StatusCode);
        Assert.Equal(HttpStatusCode.Gone, (await device.OpenLink(email.LinkToken())).StatusCode);
        Assert.Equal("loggedOut", await device.Status());
    }

    [Fact]
    public async Task The_code_stops_working_after_five_wrong_attempts()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var (loginId, email) = await device.RequestLogin("krysia@example.com");
        var wrongCode = email.Code() == "000000" ? "000001" : "000000";

        for (var attempt = 1; attempt <= 4; attempt++)
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await device.EnterCode(loginId, wrongCode)).StatusCode);
        }

        Assert.Equal(HttpStatusCode.Gone, (await device.EnterCode(loginId, wrongCode)).StatusCode);
        Assert.Equal(HttpStatusCode.Gone, (await device.EnterCode(loginId, email.Code())).StatusCode);
        Assert.Equal("loggedOut", await device.Status());
    }

    [Fact]
    public async Task A_mistyped_code_can_be_corrected()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var (loginId, email) = await device.RequestLogin("krysia@example.com");
        await device.EnterCode(loginId, email.Code() == "000000" ? "000001" : "000000");

        Assert.Equal(HttpStatusCode.NoContent, (await device.EnterCode(loginId, email.Code())).StatusCode);
    }

    [Fact]
    public async Task Made_up_codes_and_links_do_not_work()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();

        Assert.Equal(HttpStatusCode.Gone, (await device.EnterCode(Guid.NewGuid().ToString(), "123456")).StatusCode);
        Assert.Equal(HttpStatusCode.Gone, (await device.OpenLink("made-up")).StatusCode);
    }

    [Fact]
    public async Task One_address_gets_at_most_five_emails_an_hour()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        for (var i = 0; i < 5; i++)
        {
            await device.RequestLogin("krysia@example.com");
        }

        var sixth = await device.Post("/api/login", new { email = "krysia@example.com" });

        Assert.Equal(HttpStatusCode.TooManyRequests, sixth.StatusCode);
        Assert.Equal(5, app.Emails.Sent.Count);

        app.Clock.Advance(TimeSpan.FromHours(1));
        await device.RequestLogin("krysia@example.com");
        Assert.Equal(6, app.Emails.Sent.Count);
    }

    [Fact]
    public async Task One_network_cannot_try_without_limit()
    {
        await using var app = new TestApp(postgres, new() { ["Login:RequestsPerNetwork"] = "3" });
        var device = app.NewDevice();
        for (var i = 0; i < 3; i++)
        {
            Assert.Equal(HttpStatusCode.Gone, (await device.OpenLink($"guess-{i}")).StatusCode);
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, (await device.OpenLink("guess-4")).StatusCode);
    }

    [Fact]
    public async Task Changing_the_address_within_one_ipv6_network_does_not_avoid_the_limit()
    {
        await using var app = new TestApp(postgres, new()
        {
            ["Login:RequestsPerNetwork"] = "1",
            ["ForwardedHeaders_Enabled"] = "true",
        });

        Assert.Equal(HttpStatusCode.Gone, await GuessFrom("2001:db8:1:1::1"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await GuessFrom("2001:db8:1:1:ffff::2"));
        Assert.Equal(HttpStatusCode.Gone, await GuessFrom("2001:db8:1:2::1"));

        async Task<HttpStatusCode> GuessFrom(string address)
        {
            using var http = app.CreateClient();
            http.DefaultRequestHeaders.Add("X-Forwarded-For", address);
            return (await new TestDevice(app, http).OpenLink("guess")).StatusCode;
        }
    }

    [Fact]
    public async Task Asking_for_a_code_does_not_reveal_whether_the_email_has_an_account()
    {
        await using var app = new TestApp(postgres);
        await app.NewDevice().CreateAccount("krysia@example.com");
        var stranger = app.NewDevice();

        var known = await stranger.Post("/api/login", new { email = "krysia@example.com" });
        var knownEmail = app.Emails.Sent[^1];
        var unknown = await stranger.Post("/api/login", new { email = "nobody@example.com" });
        var unknownEmail = app.Emails.Sent[^1];

        Assert.Equal(HttpStatusCode.Accepted, known.StatusCode);
        Assert.Equal(known.StatusCode, unknown.StatusCode);
        Assert.Equal(await Shape(known), await Shape(unknown));
        Assert.Equal("nobody@example.com", unknownEmail.To);
        Assert.Equal(WithoutSecrets(knownEmail), WithoutSecrets(unknownEmail));

        static async Task<string> Shape(HttpResponseMessage response)
        {
            var json = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
            return string.Join(",", json.EnumerateObject().Select(p => p.Name));
        }

        static string WithoutSecrets(EmailMessage email) =>
            email.Text.Replace(email.Code(), "CODE").Replace(email.LinkToken(), "TOKEN");
    }

    [Theory]
    [InlineData("")]
    [InlineData("krysia")]
    [InlineData("krysia@example")]
    [InlineData("Krysia <krysia@example.com>")]
    [InlineData("krysia@example.com\r\nBcc: x@example.com")]
    public async Task Something_that_is_not_an_email_is_refused(string input)
    {
        await using var app = new TestApp(postgres);

        var response = await app.NewDevice().Post("/api/login", new { email = input });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(app.Emails.Sent);
    }

    [Fact]
    public async Task A_mail_failure_is_reported_and_does_not_count_towards_the_limit()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        app.Emails.IsDown = true;
        for (var i = 0; i < 6; i++)
        {
            var response = await device.Post("/api/login", new { email = "krysia@example.com" });
            Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        }

        app.Emails.IsDown = false;
        await device.LogIn("krysia@example.com");
    }
}
