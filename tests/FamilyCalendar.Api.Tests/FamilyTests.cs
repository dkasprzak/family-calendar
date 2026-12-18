using System.Net;
using FamilyCalendar.Api.Tests.Infrastructure;

namespace FamilyCalendar.Api.Tests;

public sealed class FamilyTests(PostgresServer postgres)
{
    [Fact]
    public async Task Creating_a_family_makes_its_creator_the_owner()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.CreateAccount("krysia@example.com");

        var response = await device.Post("/api/families", new { id = Guid.NewGuid(), name = " Nowakowie ", memberName = " Krysia " });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var me = await device.Me();
        Assert.Equal("ready", me.GetProperty("status").GetString());
        var family = Assert.Single(me.GetProperty("families").EnumerateArray());
        Assert.Equal("Nowakowie", family.GetProperty("name").GetString());
        Assert.Equal("Krysia", family.GetProperty("member").GetProperty("name").GetString());
        Assert.Equal("owner", family.GetProperty("member").GetProperty("role").GetString());
    }

    [Fact]
    public async Task One_family_does_not_see_another()
    {
        await using var app = new TestApp(postgres);
        var krysia = app.NewDevice();
        await krysia.CreateAccount("krysia@example.com");
        await krysia.Post("/api/families", new { id = Guid.NewGuid(), name = "Nowakowie", memberName = "Krysia" });
        var jan = app.NewDevice();
        await jan.CreateAccount("jan@example.com");

        Assert.Equal("familyNeeded", await jan.Status());

        await jan.Post("/api/families", new { id = Guid.NewGuid(), name = "Kowalscy", memberName = "Jan" });
        var family = Assert.Single((await jan.Me()).GetProperty("families").EnumerateArray());
        Assert.Equal("Kowalscy", family.GetProperty("name").GetString());
    }

    [Theory]
    [InlineData("", "Krysia")]
    [InlineData("Nowakowie", "  ")]
    [InlineData(null, null)]
    public async Task Both_names_are_required(string? name, string? memberName)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.CreateAccount("krysia@example.com");

        var response = await device.Post("/api/families", new { id = Guid.NewGuid(), name, memberName });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("familyNeeded", await device.Status());
    }

    [Fact]
    public async Task Names_that_are_too_long_are_refused()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.CreateAccount("krysia@example.com");

        var response = await device.Post(
            "/api/families", new { id = Guid.NewGuid(), name = new string('a', 61), memberName = new string('b', 41) });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_family_needs_an_account()
    {
        await using var app = new TestApp(postgres);
        var family = new { id = Guid.NewGuid(), name = "Nowakowie", memberName = "Krysia" };
        var loggedOut = app.NewDevice();
        var withoutConsent = app.NewDevice();
        await withoutConsent.LogIn("krysia@example.com");

        Assert.Equal(HttpStatusCode.Unauthorized, (await loggedOut.Post("/api/families", family)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await withoutConsent.Post("/api/families", family)).StatusCode);
    }

    [Fact]
    public async Task Repeating_a_request_whose_answer_got_lost_does_not_create_a_second_family()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.CreateAccount("krysia@example.com");
        var family = new { id = Guid.NewGuid(), name = "Nowakowie", memberName = "Krysia" };

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 3).Select(_ => device.Post("/api/families", family)));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        Assert.Single((await device.Me()).GetProperty("families").EnumerateArray());
    }

    [Fact]
    public async Task Reusing_the_id_of_somebody_elses_family_does_not_let_anybody_in()
    {
        await using var app = new TestApp(postgres);
        var family = new { id = Guid.NewGuid(), name = "Nowakowie", memberName = "Krysia" };
        var krysia = app.NewDevice();
        await krysia.CreateAccount("krysia@example.com");
        await krysia.Post("/api/families", family);
        var jan = app.NewDevice();
        await jan.CreateAccount("jan@example.com");

        Assert.Equal(HttpStatusCode.Conflict, (await jan.Post("/api/families", family)).StatusCode);
        Assert.Equal("familyNeeded", await jan.Status());
    }
}
