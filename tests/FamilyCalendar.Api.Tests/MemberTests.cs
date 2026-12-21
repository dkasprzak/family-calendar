using System.Net;
using System.Text.Json;
using FamilyCalendar.Api.Tests.Infrastructure;

namespace FamilyCalendar.Api.Tests;

public sealed class MemberTests(PostgresServer postgres)
{
    [Fact]
    public async Task An_owner_adds_somebody_with_just_a_name()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");

        var response = await device.Post(Members(familyId), new { id = Guid.NewGuid(), name = " Zosia " });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var added = JsonDocument.Parse(
            await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement;
        Assert.Equal("Zosia", added.GetProperty("name").GetString());
        Assert.Equal("teal", added.GetProperty("color").GetString());
        Assert.Equal(["Ja", "Zosia"], await device.MemberNames());
    }

    [Fact]
    public async Task An_owner_changes_a_name_and_the_color_stays()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var zosia = await device.AddMember(familyId, "Zosia");
        await device.AddMember(familyId, "Antek");
        var before = await device.MemberColors();

        var response = await device.Put($"{Members(familyId)}/{zosia}", new { name = " Zofia " });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(["Ja", "Zofia", "Antek"], await device.MemberNames());
        Assert.Equal(before, await device.MemberColors());
    }

    [Fact]
    public async Task Eight_people_have_their_own_colors_and_then_the_colors_repeat()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        for (var i = 2; i <= 9; i++)
        {
            await device.AddMember(familyId, $"Osoba {i}");
        }

        Assert.Equal(
            ["raspberry", "teal", "rust", "green", "violet", "magenta", "olive", "brown", "raspberry"],
            await device.MemberColors());
    }

    [Fact]
    public async Task People_added_at_the_same_moment_get_different_colors()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");

        await Task.WhenAll(Enumerable.Range(2, 5).Select(i => device.AddMember(familyId, $"Osoba {i}")));

        Assert.Equal(6, (await device.MemberColors()).Distinct().Count());
    }

    [Fact]
    public async Task Trying_again_after_a_lost_answer_keeps_one_person_with_the_latest_name()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var id = Guid.NewGuid();

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 3).Select(_ => device.Post(Members(familyId), new { id, name = "Zosai" })));
        var corrected = await device.Post(Members(familyId), new { id, name = "Zosia" });

        Assert.All([.. responses, corrected], r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        Assert.Equal(["Ja", "Zosia"], await device.MemberNames());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    [InlineData("12345678901234567890123456789012345678901")]
    public async Task A_name_has_1_to_40_characters(string? name)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        var familyId = await device.CreateFamily("krysia@example.com");
        var zosia = await device.AddMember(familyId, "Zosia");

        foreach (var response in (HttpResponseMessage[])
            [
                await device.Post(Members(familyId), new { id = Guid.NewGuid(), name }),
                await device.Put($"{Members(familyId)}/{zosia}", new { name }),
            ])
        {
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            var problem = JsonDocument.Parse(
                await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
            Assert.Equal("name", Assert.Single(problem.RootElement.GetProperty("errors").EnumerateObject()).Name);
        }

        Assert.Equal(["Ja", "Zosia"], await device.MemberNames());
    }

    [Fact]
    public async Task One_family_does_not_see_the_members_of_another()
    {
        await using var app = new TestApp(postgres);
        var (krysia, jan) = (app.NewDevice(), app.NewDevice());
        await krysia.AddMember(await krysia.CreateFamily("krysia@example.com"), "Zosia");
        await jan.AddMember(await jan.CreateFamily("jan@example.com", "Kowalscy"), "Ola");

        Assert.Equal(["Ja", "Zosia"], await krysia.MemberNames());
        Assert.Equal(["Ja", "Ola"], await jan.MemberNames());
    }

    [Fact]
    public async Task Somebody_elses_family_and_member_behave_like_ones_that_do_not_exist()
    {
        await using var app = new TestApp(postgres);
        var (krysia, jan) = (app.NewDevice(), app.NewDevice());
        var krysiasFamily = await krysia.CreateFamily("krysia@example.com");
        var zosia = await krysia.AddMember(krysiasFamily, "Zosia");
        var jansFamily = await jan.CreateFamily("jan@example.com", "Kowalscy");

        foreach (var familyId in (Guid[])[krysiasFamily, Guid.NewGuid()])
        {
            var added = await jan.Post(Members(familyId), new { id = Guid.NewGuid(), name = "Ola" });
            Assert.Equal(HttpStatusCode.NotFound, added.StatusCode);
        }

        foreach (var url in (string[])
            [
                $"{Members(krysiasFamily)}/{zosia}",
                $"{Members(jansFamily)}/{zosia}",
                $"{Members(jansFamily)}/{Guid.NewGuid()}",
            ])
        {
            Assert.Equal(HttpStatusCode.NotFound, (await jan.Put(url, new { name = "Ola" })).StatusCode);
        }

        Assert.Equal(["Ja", "Zosia"], await krysia.MemberNames());
    }

    [Fact]
    public async Task Reusing_the_id_of_somebody_elses_member_does_not_change_them()
    {
        await using var app = new TestApp(postgres);
        var (krysia, jan) = (app.NewDevice(), app.NewDevice());
        var zosia = await krysia.AddMember(await krysia.CreateFamily("krysia@example.com"), "Zosia");
        var jansFamily = await jan.CreateFamily("jan@example.com", "Kowalscy");

        var response = await jan.Post(Members(jansFamily), new { id = zosia, name = "Ola" });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(["Ja", "Zosia"], await krysia.MemberNames());
        Assert.Equal(["Ja"], await jan.MemberNames());
    }

    [Fact]
    public async Task Only_an_owner_manages_members()
    {
        await using var app = new TestApp(postgres);
        var (krysia, babcia) = (app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var zosia = await krysia.AddMember(familyId, "Zosia");
        var member = await krysia.AddMember(familyId, "Babcia");
        await babcia.CreateAccount("babcia@example.com");
        await babcia.AcceptInvite(await krysia.Invite(familyId, member));

        var added = await babcia.Post(Members(familyId), new { id = Guid.NewGuid(), name = "Ola" });
        var renamed = await babcia.Put($"{Members(familyId)}/{zosia}", new { name = "Ola" });

        Assert.Equal(HttpStatusCode.Forbidden, added.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, renamed.StatusCode);
        Assert.Equal(["Ja", "Zosia", "Babcia"], await babcia.MemberNames());
    }

    [Fact]
    public async Task Members_need_an_account()
    {
        await using var app = new TestApp(postgres);
        var loggedOut = app.NewDevice();
        var withoutConsent = app.NewDevice();
        await withoutConsent.LogIn("krysia@example.com");
        var url = Members(Guid.NewGuid());
        var member = new { id = Guid.NewGuid(), name = "Zosia" };

        Assert.Equal(HttpStatusCode.Unauthorized, (await loggedOut.Post(url, member)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await loggedOut.Put($"{url}/{member.id}", member)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await withoutConsent.Post(url, member)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await withoutConsent.Put($"{url}/{member.id}", member)).StatusCode);
    }

    private static string Members(Guid familyId) => $"/api/families/{familyId}/members";
}
