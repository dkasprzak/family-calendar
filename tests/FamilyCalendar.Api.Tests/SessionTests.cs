using System.Net;
using FamilyCalendar.Api.Tests.Infrastructure;
using Microsoft.AspNetCore.Mvc.Testing;

namespace FamilyCalendar.Api.Tests;

public sealed class SessionTests(PostgresServer postgres)
{
    [Fact]
    public async Task The_session_survives_closing_the_app()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var (loginId, email) = await device.RequestLogin("krysia@example.com");

        var response = await device.EnterCode(loginId, email.Code());

        // A cookie without an expiry date would be forgotten when the browser closes.
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"));
        Assert.Contains("expires=", cookie);
        Assert.Contains("httponly", cookie);
        Assert.Contains("samesite=lax", cookie);
    }

    [Fact]
    public async Task A_device_in_use_stays_logged_in()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.CreateAccount("krysia@example.com");

        for (var i = 0; i < 4; i++)
        {
            app.Clock.Advance(TimeSpan.FromDays(100));
            Assert.Equal("familyNeeded", await device.Status());
        }
    }

    [Fact]
    public async Task A_device_unused_for_180_days_is_logged_out()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.CreateAccount("krysia@example.com");

        app.Clock.Advance(TimeSpan.FromDays(180));

        Assert.Equal("loggedOut", await device.Status());
    }

    [Fact]
    public async Task Without_consent_the_confirmed_email_is_forgotten_after_an_hour()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.LogIn("krysia@example.com");

        app.Clock.Advance(TimeSpan.FromHours(1));

        Assert.Equal("loggedOut", await device.Status());
    }

    [Fact]
    public async Task Logging_out_ends_the_session_for_good_but_only_on_this_device()
    {
        await using var app = new TestApp(postgres);
        var tablet = app.NewDevice();
        await tablet.CreateAccount("krysia@example.com");

        using var rawPhone = app.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });
        var phone = new TestDevice(app, rawPhone);
        var (loginId, email) = await phone.RequestLogin("krysia@example.com");
        var login = await phone.EnterCode(loginId, email.Code());
        var stolenCookie = login.Headers.GetValues("Set-Cookie").Single().Split(';')[0];
        rawPhone.DefaultRequestHeaders.Add("Cookie", stolenCookie);
        Assert.Equal("familyNeeded", await phone.Status());

        Assert.Equal(HttpStatusCode.NoContent, (await phone.Post("/api/logout")).StatusCode);

        Assert.Equal("loggedOut", await phone.Status());
        Assert.Equal("familyNeeded", await tablet.Status());
    }

    [Fact]
    public async Task Logging_in_as_somebody_else_replaces_the_session()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.CreateAccount("krysia@example.com");

        await device.LogIn("jan@example.com");

        Assert.Equal("jan@example.com", (await device.Me()).GetProperty("email").GetString());
    }
}
