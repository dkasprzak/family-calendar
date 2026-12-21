using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FamilyCalendar.Api.Tests.Infrastructure;

namespace FamilyCalendar.Api.Tests;

/// <summary>Today is 18 December 2026.</summary>
public sealed class SearchTests(PostgresServer postgres)
{
    [Fact]
    public async Task Coming_events_start_from_the_nearest_and_past_ones_from_the_latest()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await Add(device, familyId, "Basen w marcu", "2027-03-01");
        await Add(device, familyId, "Basen wieczorem", "2027-01-12", startTime: "17:00");
        await Add(device, familyId, "Basen rano", "2027-01-12", startTime: "08:00");
        await Add(device, familyId, "Basen dziś", "2026-12-18", startTime: "07:00");
        await Add(device, familyId, "Basen wczoraj rano", "2026-12-17", startTime: "08:00");
        await Add(device, familyId, "Basen wczoraj wieczorem", "2026-12-17", startTime: "17:00");
        await Add(device, familyId, "Basen w zeszłym roku", "2025-06-01");
        await Add(device, familyId, "Kino", "2027-01-12");

        var (upcoming, past) = await Search(device, "basen");

        Assert.Equal(["Basen dziś", "Basen rano", "Basen wieczorem", "Basen w marcu"], upcoming);
        Assert.Equal(["Basen wczoraj wieczorem", "Basen wczoraj rano", "Basen w zeszłym roku"], past);
    }

    [Fact]
    public async Task Today_changes_at_midnight_in_Warsaw()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await Add(device, familyId, "Basen", "2026-12-18");

        app.Clock.SetUtcNow(new DateTimeOffset(2026, 12, 18, 22, 59, 0, TimeSpan.Zero));
        Assert.Equal(["Basen"], (await Search(device, "basen")).Upcoming);

        app.Clock.SetUtcNow(new DateTimeOffset(2026, 12, 18, 23, 0, 0, TimeSpan.Zero));
        Assert.Equal(["Basen"], (await Search(device, "basen")).Past);
    }

    [Fact]
    public async Task A_multi_day_event_under_way_is_still_coming_and_ends_the_past_once_over()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await AddMultiDay(device, familyId, "Wyjazd w góry", "2026-12-16", "2026-12-18");
        await AddMultiDay(device, familyId, "Wyjazd nad morze", "2026-12-10", "2026-12-17");
        await Add(device, familyId, "Wyjazd na jeden dzień", "2026-12-12");

        var (upcoming, past) = await Search(device, "wyjazd");

        Assert.Equal(["Wyjazd w góry"], upcoming);
        Assert.Equal(["Wyjazd nad morze", "Wyjazd na jeden dzień"], past);
    }

    [Theory]
    [InlineData("grudzień")]
    [InlineData("styczeń")]
    [InlineData("luty")]
    [InlineData("marzec", false)]
    [InlineData("listopad", false)]
    public async Task A_multi_day_event_is_found_by_every_month_it_lasts_in(string month, bool isFound = true)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await AddMultiDay(device, familyId, "Wyjazd", "2026-12-27", "2027-02-02");

        Assert.Equal(isFound ? ["Wyjazd"] : [], (await Search(device, month)).Upcoming);
    }

    [Theory]
    [InlineData("okulista")]
    [InlineData("oku")] // Still being typed.
    [InlineData("lipowa")]
    [InlineData("Zosia")]
    [InlineData("styczeń")]
    [InlineData("stycznia")]
    [InlineData("w styczniu", false)] // Nothing in the event starts with "w".
    [InlineData("okulista Zosia lipowa styczeń")]
    [InlineData("okulista luty", false)]
    [InlineData("okulista Antek", false)]
    [InlineData("kulista", false)]
    [InlineData("okulary", false)] // Only in the note.
    [InlineData("  ", false)]
    [InlineData("?!", false)]
    public async Task Every_word_must_match_the_title_place_people_or_month(string query, bool isFound = true)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var zosia = await device.AddMember(familyId, "Zosia");
        await device.AddMember(familyId, "Antek");
        await Add(
            device, familyId, "Okulista", "2027-01-12", place: "ul. Lipowa 3", note: "Wziąć okulary.", concerns: [zosia]);

        Assert.Equal(isFound ? ["Okulista"] : [], (await Search(device, query)).Upcoming);
    }

    [Theory]
    [InlineData("źrebię łąka")]
    [InlineData("ZREBIE LAKA")]
    [InlineData("z\u0301rebie\u0328")] // Letters and their marks apart, as some keyboards send them.
    public async Task Polish_letters_and_case_do_not_matter(string query)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await Add(device, familyId, "Źrebię", "2027-01-12", place: "Łąka");
        await Add(device, familyId, "Zrebie bez ogonkow", "2027-01-13", place: "laka");

        Assert.Equal(["Źrebię", "Zrebie bez ogonkow"], (await Search(device, query)).Upcoming);
    }

    [Fact]
    public async Task An_event_of_the_whole_family_is_found_by_the_name_of_anybody_in_it()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var zosia = await device.AddMember(familyId, "Zosia");
        var antek = await device.AddMember(familyId, "Antek");
        await Add(device, familyId, "Wigilia", "2026-12-24");
        await Add(device, familyId, "Basen", "2026-12-28", concerns: [zosia]);
        await Add(device, familyId, "Kino", "2026-12-29", concerns: [antek]);

        Assert.Equal(["Wigilia", "Basen"], (await Search(device, "Zosia")).Upcoming);
    }

    [Theory]
    [InlineData("lekarz")]
    [InlineData("LEKARZA")]
    [InlineData("leka")]
    [InlineData("doktor")]
    public async Task Doctor_means_every_specialist_and_examination(string query)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        string[] found =
        [
            "Kardiolog, dr Nowak", "Okulista", "Wizyta u dentysty", "Badanie krwi", "Dr Wiśniewska", "USG", "Lekarz",
            "Neurochirurg",
        ];
        foreach (var title in (string[])[.. found, "Drzwi do naprawy", "Zebranie w szkole", "Wywiadówka"])
        {
            await Add(device, familyId, title, "2027-01-12");
        }

        Assert.Equal(found.Order(), (await Search(device, query)).Upcoming.Order());
    }

    [Theory]
    [InlineData("dentysta", "Ortodonta")]
    [InlineData("pediatry", "Pediatra")]
    [InlineData("okulistę", "Wizyta u okulisty")]
    [InlineData("okulista", "Badanie wzroku")]
    [InlineData("badania", "Morfologia")]
    public async Task Other_everyday_words_also_have_their_meanings(string query, string title)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await Add(device, familyId, title, "2027-01-12");
        await Add(device, familyId, "Kardiolog", "2027-01-12");

        Assert.Equal([title], (await Search(device, query)).Upcoming);
    }

    [Theory]
    [InlineData("uro")]
    [InlineData("urodziny k")]
    [InlineData("urodziny Kot")]
    [InlineData("kot")]
    public async Task An_event_is_suggested_before_its_words_are_finished(string query)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await Add(device, familyId, "Urodziny Kota", "2027-01-12");
        await Add(device, familyId, "Basen", "2027-01-12");

        Assert.Equal(["Urodziny Kota"], (await Search(device, query)).Upcoming);
    }

    [Fact]
    public async Task A_street_named_after_a_hospital_is_not_a_doctor()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        await Add(device, familyId, "Basen", "2027-01-12", place: "ul. Szpitalna 5");
        await Add(device, familyId, "Kontrola", "2027-01-12", place: "Szpital Bielański");

        Assert.Equal(["Kontrola"], (await Search(device, "lekarz")).Upcoming);
    }

    [Fact]
    public async Task Maja_is_a_person_and_not_the_month_of_May()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var maja = await device.AddMember(familyId, "Maja");
        var antek = await device.AddMember(familyId, "Antek");
        await Add(device, familyId, "Okulista", "2027-01-12", concerns: [maja]);
        await Add(device, familyId, "Dentysta", "2027-05-12", concerns: [antek]);

        Assert.Equal(["Okulista"], (await Search(device, "lekarz Maja")).Upcoming);
        Assert.Equal(["Dentysta"], (await Search(device, "lekarz maju")).Upcoming);
    }

    [Fact]
    public async Task A_doctor_can_be_narrowed_to_a_month_and_a_person()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var zosia = await device.AddMember(familyId, "Zosia");
        var antek = await device.AddMember(familyId, "Antek");
        await Add(device, familyId, "Kardiolog", "2027-01-12", concerns: [zosia]);
        await Add(device, familyId, "Okulista", "2027-01-13", concerns: [antek]);
        await Add(device, familyId, "Dentysta", "2027-02-01", concerns: [zosia]);

        Assert.Equal(["Kardiolog", "Okulista"], (await Search(device, "lekarz styczeń")).Upcoming);
        Assert.Equal(["Kardiolog"], (await Search(device, "lekarz styczeń zosia")).Upcoming);
    }

    [Fact]
    public async Task A_result_carries_everything_the_calendar_shows()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var zosia = await device.AddMember(familyId, "Zosia");
        await Add(device, familyId, "Okulista", "2027-01-12", "10:20", "ul. Lipowa 3", "Wziąć okulary.", [zosia]);

        var response = await device.Get("/api/events/search?q=okulista");

        var result = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        Assert.Equal(
            Assert.Single(await device.Events()).GetRawText(),
            Assert.Single(result.GetProperty("upcoming").EnumerateArray()).GetRawText());
    }

    [Theory]
    [InlineData("lekarz")]
    [InlineData("okulista")]
    [InlineData("lipowa")]
    [InlineData("zosia")]
    [InlineData("styczeń")]
    public async Task One_family_does_not_find_the_events_of_another(string query)
    {
        await using var app = new TestApp(postgres);
        var (krysia, jan) = (app.NewDevice(), app.NewDevice());
        var krysiasFamily = await krysia.CreateFamily("krysia@example.com");
        var zosia = await krysia.AddMember(krysiasFamily, "Zosia");
        foreach (var date in (string[])["2026-01-12", "2027-01-12"])
        {
            await Add(krysia, krysiasFamily, "Okulista", date, place: "ul. Lipowa 3", concerns: [zosia]);
        }

        var jansFamily = await jan.CreateFamily("jan@example.com", "Kowalscy");
        // Concerns the whole of his Family, so it must not be found by the name of somebody in hers.
        await Add(jan, jansFamily, "Basen", "2027-02-12");

        var (upcoming, past) = await Search(jan, query);
        Assert.Empty(upcoming);
        Assert.Empty(past);
        (upcoming, past) = await Search(krysia, query);
        Assert.Equal(["Okulista"], upcoming);
        Assert.Equal(["Okulista"], past);
    }

    [Fact]
    public async Task Searching_needs_an_account_and_a_query()
    {
        await using var app = new TestApp(postgres);
        var (loggedOut, withoutConsent, krysia) = (app.NewDevice(), app.NewDevice(), app.NewDevice());
        await withoutConsent.LogIn("jan@example.com");
        await krysia.CreateFamily("krysia@example.com");

        Assert.Equal(HttpStatusCode.Unauthorized, (await loggedOut.Get("/api/events/search?q=basen")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await withoutConsent.Get("/api/events/search?q=basen")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await krysia.Get("/api/events/search")).StatusCode);
    }

    private static async Task<(string?[] Upcoming, string?[] Past)> Search(TestDevice device, string query)
    {
        var response = await device.Get($"/api/events/search?q={Uri.EscapeDataString(query)}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        string?[] Titles(string group) =>
            [.. body.GetProperty(group).EnumerateArray().Select(e => e.GetProperty("title").GetString())];
        return (Titles("upcoming"), Titles("past"));
    }

    private static async Task AddMultiDay(TestDevice device, Guid familyId, string title, string date, string endDate)
    {
        var response = await device.Post("/api/events", new { id = Guid.NewGuid(), familyId, title, date, endDate });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    private static async Task Add(
        TestDevice device, Guid familyId, string title, string date, string? startTime = null, string? place = null,
        string? note = null, Guid[]? concerns = null)
    {
        var response = await device.Post(
            "/api/events", new { id = Guid.NewGuid(), familyId, title, date, startTime, place, note, concerns });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }
}
