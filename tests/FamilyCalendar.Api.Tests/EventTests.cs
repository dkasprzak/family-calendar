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
        foreach (var optional in (string[])["endDate", "startTime", "endTime", "place", "note"])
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

    [Fact]
    public async Task A_multi_day_event_is_one_event_that_ends_on_a_later_day()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");

        var response = await device.Post("/api/events", new
        {
            id = Guid.NewGuid(), familyId, title = "Wyjazd", date = "2026-12-27", endDate = "2027-01-02",
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var saved = Assert.Single(await device.Events());
        Assert.Equal("2026-12-27", saved.GetProperty("date").GetString());
        Assert.Equal("2027-01-02", saved.GetProperty("endDate").GetString());
    }

    [Fact]
    public async Task An_event_that_ends_on_its_own_day_lasts_one_day()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");

        await device.Post("/api/events", new
        {
            id = Guid.NewGuid(), familyId, title = "Imieniny", date = "2026-12-27", endDate = "2026-12-27",
        });

        Assert.Equal(JsonValueKind.Null, Assert.Single(await device.Events()).GetProperty("endDate").ValueKind);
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

    [Fact]
    public async Task A_multi_day_event_belongs_to_every_day_it_lasts_but_starts_only_once()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await Add(device, familyId, "Sylwester", "2026-12-31");
        await device.Post("/api/events", new
        {
            id = Guid.NewGuid(), familyId, title = "Wyjazd", date = "2026-12-27", endDate = "2027-01-02",
        });

        Assert.Equal(["Wyjazd"], await device.EventTitles("?from=2027-01-01&to=2027-01-31"));
        Assert.Equal(["Wyjazd"], await device.EventTitles("?from=2027-01-02&to=2027-01-02"));
        Assert.Empty(await device.EventTitles("?from=2027-01-03"));
        Assert.Empty(await device.EventTitles("?to=2026-12-26"));
        Assert.Equal(["Wyjazd", "Sylwester"], await device.EventTitles("?from=2026-12-28&to=2026-12-31"));
        // What is still ahead of somebody on 28 December: the Multi-day Event is already under way.
        Assert.Equal(["Sylwester"], await device.EventTitles("?startingFrom=2026-12-29"));
        Assert.Equal(["Wyjazd", "Sylwester"], await device.EventTitles("?startingFrom=2026-12-27&take=5"));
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

    [Theory]
    [InlineData("2026-12-26", null, "endDate")]
    [InlineData("2027-01-02", "10:00", "startTime")] // A Multi-day Event takes whole days.
    public async Task A_multi_day_event_cannot_end_before_it_starts_nor_have_hours(
        string endDate, string? startTime, string wrongField)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");

        var response = await device.Post("/api/events", new
        {
            id = Guid.NewGuid(), familyId, title = "Wyjazd", date = "2026-12-27", endDate, startTime,
        });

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
    public async Task An_event_concerns_one_person_several_or_the_whole_family()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var zosia = await device.AddMember(familyId, "Zosia");
        var antek = await device.AddMember(familyId, "Antek");

        await AddConcerning(device, familyId, "2027-01-01", [zosia]);
        await AddConcerning(device, familyId, "2027-01-02", [antek, zosia, antek]);
        await AddConcerning(device, familyId, "2027-01-03", []);
        await Add(device, familyId, "Bez wskazania", "2027-01-04");

        // In the order of the Family, not the one in which they were named.
        Assert.Equal(["Zosia", "Zosia, Antek", "", ""], (await device.Events()).Select(ConcernedNames));
        var concerned = (await device.Events())[0].GetProperty("concerns")[0];
        Assert.Equal(zosia, concerned.GetProperty("id").GetGuid());
        Assert.Equal("teal", concerned.GetProperty("color").GetString());
    }

    [Fact]
    public async Task An_event_shows_the_current_name_of_the_person_it_concerns()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var zosia = await device.AddMember(familyId, "Zosia");
        await AddConcerning(device, familyId, "2027-01-01", [zosia]);

        await device.Put($"/api/families/{familyId}/members/{zosia}", new { name = "Zofia" });

        Assert.Equal("Zofia", ConcernedNames(Assert.Single(await device.Events())));
    }

    [Fact]
    public async Task Trying_again_also_corrects_whom_the_event_concerns()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var zosia = await device.AddMember(familyId, "Zosia");
        var antek = await device.AddMember(familyId, "Antek");
        var id = Guid.NewGuid();
        Task<HttpResponseMessage> Save(Guid[] concerns) => device.Post(
            "/api/events", new { id, familyId, title = "Basen", date = "2027-01-12", concerns });

        var responses = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => Save([zosia])));
        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        Assert.Equal("Zosia", ConcernedNames(Assert.Single(await device.Events())));

        await Save([antek]);
        Assert.Equal("Antek", ConcernedNames(Assert.Single(await device.Events())));
    }

    [Fact]
    public async Task An_event_cannot_concern_a_member_of_another_family()
    {
        await using var app = new TestApp(postgres);
        var (krysia, jan) = (app.NewDevice(), app.NewDevice());
        var zosia = await krysia.AddMember(await krysia.CreateFamily("krysia@example.com"), "Zosia");
        var jansFamily = await jan.CreateFamily("jan@example.com", "Kowalscy");
        var ola = await jan.AddMember(jansFamily, "Ola");
        var id = Guid.NewGuid();
        await jan.Post("/api/events", new { id, familyId = jansFamily, title = "Basen", date = "2027-01-12" });

        var answers = new List<string>();
        // A new event and one being saved again, with a person who exists elsewhere or nowhere.
        foreach (var eventId in (Guid[])[Guid.NewGuid(), id])
        {
            foreach (var stranger in (Guid[])[zosia, Guid.NewGuid()])
            {
                var response = await jan.Post("/api/events", new
                {
                    id = eventId, familyId = jansFamily, title = "Kino", date = "2027-01-12",
                    concerns = (Guid[])[ola, stranger],
                });
                Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
                var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
                answers.Add(JsonDocument.Parse(body).RootElement.GetProperty("errors").GetRawText());
            }
        }

        // Nothing tells the stranger's id from one that does not exist.
        Assert.Contains("concerns", Assert.Single(answers.Distinct()));
        Assert.Equal(["Basen"], await jan.EventTitles());
        Assert.Empty(await krysia.Events());
    }

    [Fact]
    public async Task One_family_does_not_see_whom_the_events_of_another_concern()
    {
        await using var app = new TestApp(postgres);
        var (krysia, jan) = (app.NewDevice(), app.NewDevice());
        var krysiasFamily = await krysia.CreateFamily("krysia@example.com");
        await AddConcerning(krysia, krysiasFamily, "2027-01-12", [await krysia.AddMember(krysiasFamily, "Zosia")]);
        var jansFamily = await jan.CreateFamily("jan@example.com", "Kowalscy");
        await AddConcerning(jan, jansFamily, "2027-01-12", [await jan.AddMember(jansFamily, "Ola")]);

        Assert.Equal("Zosia", ConcernedNames(Assert.Single(await krysia.Events())));
        Assert.Equal("Ola", ConcernedNames(Assert.Single(await jan.Events())));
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

    private static string ConcernedNames(JsonElement calendarEvent) => string.Join(
        ", ", calendarEvent.GetProperty("concerns").EnumerateArray().Select(m => m.GetProperty("name").GetString()));

    private static async Task AddConcerning(TestDevice device, Guid familyId, string date, Guid[] concerns)
    {
        var response = await device.Post(
            "/api/events", new { id = Guid.NewGuid(), familyId, title = "Basen", date, concerns });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    private static async Task Add(
        TestDevice device, Guid familyId, string title, string date, string? startTime = null)
    {
        var response = await device.Post("/api/events", new { id = Guid.NewGuid(), familyId, title, date, startTime });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }
}
