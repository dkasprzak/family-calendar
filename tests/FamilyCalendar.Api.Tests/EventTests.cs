using System.Net;
using System.Text.Json;
using FamilyCalendar.Api.Tests.Infrastructure;

namespace FamilyCalendar.Api.Tests;

public sealed class EventTests(PostgresServer postgres)
{
    [Fact]
    public async Task A_title_and_a_date_are_enough()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");

        var response = await device.Post(
            "/api/events", new { id = Guid.NewGuid(), familyId, title = " Okulista ", date = "2027-01-12" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var saved = Assert.Single(await device.Events());
        Assert.Equal("Okulista", saved.GetProperty("title").GetString());
        Assert.Equal("2027-01-12", saved.GetProperty("date").GetString());
        Assert.Equal(familyId, saved.GetProperty("familyId").GetGuid());
        foreach (var optional in (string[])["startTime", "endTime", "place", "note"])
        {
            Assert.Equal(JsonValueKind.Null, saved.GetProperty(optional).ValueKind);
        }
    }

    [Fact]
    public async Task Hours_place_and_note_are_kept()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");

        await device.Post("/api/events", new
        {
            id = Guid.NewGuid(), familyId, title = "Okulista", date = "2027-01-12",
            startTime = "10:20", endTime = "11:00", place = " ul. Lipowa 3 ", note = "Wziąć okulary.",
        });

        var saved = Assert.Single(await device.Events());
        Assert.Equal("10:20:00", saved.GetProperty("startTime").GetString());
        Assert.Equal("11:00:00", saved.GetProperty("endTime").GetString());
        Assert.Equal("ul. Lipowa 3", saved.GetProperty("place").GetString());
        Assert.Equal("Wziąć okulary.", saved.GetProperty("note").GetString());
    }

    [Theory]
    [InlineData("2027-03-27", "10:00")]
    [InlineData("2027-03-29", "10:00")]
    [InlineData("2027-03-28", "02:30")] // The hour that does not exist in Warsaw that day.
    [InlineData("2027-10-31", "02:30")] // The hour that happens twice.
    public async Task An_hour_stays_the_same_after_the_clocks_change(string date, string startTime)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await device.Post("/api/events", new { id = Guid.NewGuid(), familyId, title = "Okulista", date, startTime });

        app.Clock.SetUtcNow(new DateTimeOffset(2027, 3, 28, 12, 0, 0, TimeSpan.Zero));

        var saved = Assert.Single(await device.Events());
        Assert.Equal(date, saved.GetProperty("date").GetString());
        Assert.Equal($"{startTime}:00", saved.GetProperty("startTime").GetString());
    }

    [Fact]
    public async Task Events_come_in_the_order_they_happen_with_all_day_ones_first()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await Add(device, familyId, "Basen", "2027-01-12", "17:00");
        await Add(device, familyId, "Dentysta", "2027-01-13", "08:00");
        await Add(device, familyId, "Okulista", "2027-01-12", "09:00");
        await Add(device, familyId, "Imieniny", "2027-01-12");

        Assert.Equal(["Imieniny", "Okulista", "Basen", "Dentysta"], await device.EventTitles());
    }

    [Fact]
    public async Task Events_can_be_narrowed_to_days_and_to_the_nearest_ones()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        foreach (var date in (string[])["2026-11-30", "2026-12-01", "2026-12-31", "2027-01-01"])
        {
            await Add(device, familyId, date, date);
        }

        Assert.Equal(["2026-12-01", "2026-12-31"], await device.EventTitles("?from=2026-12-01&to=2026-12-31"));
        Assert.Equal(["2026-12-01", "2026-12-31"], await device.EventTitles("?from=2026-12-01&take=2"));
        Assert.Equal(HttpStatusCode.BadRequest, (await device.Get("/api/events?take=0")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await device.Get("/api/events?from=jutro")).StatusCode);
    }

    [Theory]
    [InlineData("  ", "2027-01-12", null, null, "title")]
    [InlineData(null, "2027-01-12", null, null, "title")]
    [InlineData("Okulista", null, null, null, "date")]
    [InlineData("Okulista", "2027-01-12", null, "11:00", "endTime")]
    [InlineData("Okulista", "2027-01-12", "11:00", "11:00", "endTime")]
    [InlineData("Okulista", "2027-01-12", "11:00", "10:00", "endTime")]
    public async Task What_is_wrong_is_named(
        string? title, string? date, string? startTime, string? endTime, string wrongField)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");

        var response = await device.Post(
            "/api/events", new { id = Guid.NewGuid(), familyId, title, date, startTime, endTime });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = JsonDocument.Parse(
            await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        Assert.Equal(wrongField, Assert.Single(problem.RootElement.GetProperty("errors").EnumerateObject()).Name);
        Assert.Empty(await device.Events());
    }

    [Fact]
    public async Task Texts_that_are_too_long_are_refused()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");

        var response = await device.Post("/api/events", new
        {
            id = Guid.NewGuid(), familyId, date = "2027-01-12",
            title = new string('a', 101), place = new string('b', 201), note = new string('c', 1001),
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(await device.Events());
    }

    [Fact]
    public async Task Trying_again_after_a_lost_answer_keeps_one_event_in_its_latest_version()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var id = Guid.NewGuid();

        var responses = await Task.WhenAll(Enumerable.Range(0, 3).Select(
            _ => device.Post("/api/events", new { id, familyId, title = "Okulsta", date = "2027-01-12" })));
        var corrected = await device.Post("/api/events", new { id, familyId, title = "Okulista", date = "2027-01-13" });

        Assert.All([.. responses, corrected], r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        var saved = Assert.Single(await device.Events());
        Assert.Equal("Okulista", saved.GetProperty("title").GetString());
        Assert.Equal("2027-01-13", saved.GetProperty("date").GetString());
    }

    [Theory]
    [InlineData("")]
    [InlineData("?from=2027-01-01&to=2027-01-31")]
    [InlineData("?from=2027-01-01&take=7")]
    public async Task One_family_does_not_see_the_events_of_another(string query)
    {
        await using var app = new TestApp(postgres);
        var (krysia, jan) = (app.NewDevice(), app.NewDevice());
        await Add(krysia, await krysia.CreateFamily("krysia@example.com"), "Okulista", "2027-01-12");
        await Add(jan, await jan.CreateFamily("jan@example.com", "Kowalscy"), "Basen", "2027-01-12");

        Assert.Equal(["Okulista"], await krysia.EventTitles(query));
        Assert.Equal(["Basen"], await jan.EventTitles(query));
    }

    [Fact]
    public async Task Somebody_elses_family_behaves_like_one_that_does_not_exist()
    {
        await using var app = new TestApp(postgres);
        var (krysia, jan) = (app.NewDevice(), app.NewDevice());
        var krysiasFamily = await krysia.CreateFamily("krysia@example.com");
        await jan.CreateFamily("jan@example.com", "Kowalscy");

        foreach (var familyId in (Guid[])[krysiasFamily, Guid.NewGuid()])
        {
            var response = await jan.Post(
                "/api/events", new { id = Guid.NewGuid(), familyId, title = "Basen", date = "2027-01-12" });
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        }

        Assert.Empty(await krysia.Events());
    }

    [Fact]
    public async Task Reusing_the_id_of_somebody_elses_event_does_not_change_it()
    {
        await using var app = new TestApp(postgres);
        var (krysia, jan) = (app.NewDevice(), app.NewDevice());
        var krysiasFamily = await krysia.CreateFamily("krysia@example.com");
        var jansFamily = await jan.CreateFamily("jan@example.com", "Kowalscy");
        var id = Guid.NewGuid();
        await krysia.Post("/api/events", new { id, familyId = krysiasFamily, title = "Okulista", date = "2027-01-12" });

        var response = await jan.Post("/api/events", new { id, familyId = jansFamily, title = "Basen", date = "2027-01-12" });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Empty(await jan.Events());
        Assert.Equal(["Okulista"], await krysia.EventTitles());
    }

    [Fact]
    public async Task Events_need_an_account()
    {
        await using var app = new TestApp(postgres);
        var loggedOut = app.NewDevice();
        var withoutConsent = app.NewDevice();
        await withoutConsent.LogIn("krysia@example.com");
        var newEvent = new { id = Guid.NewGuid(), familyId = Guid.NewGuid(), title = "Basen", date = "2027-01-12" };

        Assert.Equal(HttpStatusCode.Unauthorized, (await loggedOut.Get("/api/events")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await loggedOut.Post("/api/events", newEvent)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await withoutConsent.Get("/api/events")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await withoutConsent.Post("/api/events", newEvent)).StatusCode);
    }

    private static async Task Add(
        TestDevice device, Guid familyId, string title, string date, string? startTime = null)
    {
        var response = await device.Post("/api/events", new { id = Guid.NewGuid(), familyId, title, date, startTime });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }
}
