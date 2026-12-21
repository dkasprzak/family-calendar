using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FamilyCalendar.Api.Tests.Infrastructure;

namespace FamilyCalendar.Api.Tests;

public sealed class InviteTests(PostgresServer postgres)
{
    [Fact]
    public async Task A_new_person_joins_as_the_member_who_is_already_in_the_calendar()
    {
        await using var app = new TestApp(postgres);
        var (krysia, zosia) = (app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var member = await krysia.AddMember(familyId, "Zosia");
        await krysia.Post("/api/events", new
        {
            id = Guid.NewGuid(), familyId, title = "Basen", date = "2027-01-12", concerns = new[] { member },
        });
        var token = await krysia.Invite(familyId, member);

        await zosia.CreateAccount("zosia@example.com");
        var response = await zosia.AcceptInvite(token);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var family = Assert.Single((await zosia.Me()).GetProperty("families").EnumerateArray());
        Assert.Equal(familyId, family.GetProperty("id").GetGuid());
        Assert.Equal(member, family.GetProperty("member").GetProperty("id").GetGuid());
        Assert.Equal("member", family.GetProperty("member").GetProperty("role").GetString());
        Assert.Equal(["Ja", "Zosia"], await zosia.MemberNames());
        Assert.Equal(["Basen"], await zosia.EventTitles("?from=2027-01-01&to=2027-01-31"));
    }

    [Fact]
    public async Task The_link_tells_somebody_not_logged_in_who_invites_them_and_as_whom()
    {
        await using var app = new TestApp(postgres);
        var (krysia, stranger) = (app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var token = await krysia.Invite(familyId, await krysia.AddMember(familyId, "Zosia"));

        var invite = await Read(await stranger.OpenInvite(token));

        Assert.Equal("valid", invite.GetProperty("state").GetString());
        Assert.Equal("Nowakowie", invite.GetProperty("familyName").GetString());
        Assert.Equal("Zosia", invite.GetProperty("memberName").GetString());
        Assert.Equal("Ja", invite.GetProperty("invitedBy").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.OpenInvite("not-a-token")).StatusCode);
    }

    [Fact]
    public async Task A_link_works_once_and_then_says_so()
    {
        await using var app = new TestApp(postgres);
        var (krysia, zosia, other) = (app.NewDevice(), app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var token = await krysia.Invite(familyId, await krysia.AddMember(familyId, "Zosia"));
        await zosia.CreateAccount("zosia@example.com");
        await other.CreateAccount("ktos@example.com");
        Assert.Equal(HttpStatusCode.NoContent, (await zosia.AcceptInvite(token)).StatusCode);

        var refused = await Read(await other.AcceptInvite(token), HttpStatusCode.Gone);

        Assert.Equal("used", refused.GetProperty("state").GetString());
        Assert.Equal("Ja", refused.GetProperty("invitedBy").GetString());
        Assert.Equal("used", (await Read(await other.OpenInvite(token))).GetProperty("state").GetString());
        Assert.Equal("familyNeeded", await other.Status());
        Assert.Equal("ready", await zosia.Status());
    }

    [Fact]
    public async Task A_link_works_for_7_days()
    {
        await using var app = new TestApp(postgres);
        var (krysia, zosia, antek) = (app.NewDevice(), app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var forZosia = await krysia.Invite(familyId, await krysia.AddMember(familyId, "Zosia"));
        var forAntek = await krysia.Invite(familyId, await krysia.AddMember(familyId, "Antek"));
        await zosia.CreateAccount("zosia@example.com");
        await antek.CreateAccount("antek@example.com");

        app.Clock.Advance(TimeSpan.FromDays(7) - TimeSpan.FromMinutes(1));
        Assert.Equal(HttpStatusCode.NoContent, (await zosia.AcceptInvite(forZosia)).StatusCode);
        app.Clock.Advance(TimeSpan.FromMinutes(1));
        var refused = await Read(await antek.AcceptInvite(forAntek), HttpStatusCode.Gone);

        Assert.Equal("expired", refused.GetProperty("state").GetString());
        Assert.Equal("familyNeeded", await antek.Status());
    }

    [Fact]
    public async Task Somebody_already_in_the_family_is_told_so_and_the_link_stays_valid()
    {
        await using var app = new TestApp(postgres);
        var (krysia, zosia) = (app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var token = await krysia.Invite(familyId, await krysia.AddMember(familyId, "Zosia"));

        var refused = await Read(await krysia.AcceptInvite(token), HttpStatusCode.Conflict);

        Assert.Equal("Nowakowie", refused.GetProperty("familyName").GetString());
        Assert.Equal(["Ja", "Zosia"], await krysia.MemberNames());
        await zosia.CreateAccount("zosia@example.com");
        Assert.Equal(HttpStatusCode.NoContent, (await zosia.AcceptInvite(token)).StatusCode);
    }

    [Fact]
    public async Task Trying_again_after_a_lost_answer_still_succeeds()
    {
        await using var app = new TestApp(postgres);
        var (krysia, zosia) = (app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var token = await krysia.Invite(familyId, await krysia.AddMember(familyId, "Zosia"));
        await zosia.CreateAccount("zosia@example.com");

        var responses = await Task.WhenAll(Enumerable.Range(0, 3).Select(_ => zosia.AcceptInvite(token)));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.NoContent, r.StatusCode));
        Assert.Equal(["Ja", "Zosia"], await zosia.MemberNames());
    }

    [Fact]
    public async Task Of_two_people_at_once_only_one_joins()
    {
        await using var app = new TestApp(postgres);
        var (krysia, zosia, other) = (app.NewDevice(), app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var token = await krysia.Invite(familyId, await krysia.AddMember(familyId, "Zosia"));
        await zosia.CreateAccount("zosia@example.com");
        await other.CreateAccount("ktos@example.com");

        var responses = await Task.WhenAll(zosia.AcceptInvite(token), other.AcceptInvite(token));

        Assert.Equal(
            [HttpStatusCode.NoContent, HttpStatusCode.Gone], responses.Select(r => r.StatusCode).Order());
        Assert.Equal(1, new[] { await zosia.Status(), await other.Status() }.Count(s => s == "ready"));
    }

    [Fact]
    public async Task A_revoked_link_says_so_and_a_new_one_works()
    {
        await using var app = new TestApp(postgres);
        var (krysia, zosia) = (app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var member = await krysia.AddMember(familyId, "Zosia");
        var revoked = await krysia.Invite(familyId, member);
        await zosia.CreateAccount("zosia@example.com");

        Assert.Equal(HttpStatusCode.NoContent, (await krysia.Delete(Invites(familyId, member))).StatusCode);

        var refused = await Read(await zosia.AcceptInvite(revoked), HttpStatusCode.Gone);
        Assert.Equal("revoked", refused.GetProperty("state").GetString());
        Assert.Equal(HttpStatusCode.NoContent, (await zosia.AcceptInvite(await krysia.Invite(familyId, member))).StatusCode);
    }

    [Fact]
    public async Task A_new_link_replaces_the_one_before()
    {
        await using var app = new TestApp(postgres);
        var (krysia, zosia) = (app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var member = await krysia.AddMember(familyId, "Zosia");
        var first = await krysia.Invite(familyId, member);

        var second = await krysia.Invite(familyId, member);

        Assert.Equal("revoked", (await Read(await zosia.OpenInvite(first))).GetProperty("state").GetString());
        Assert.Equal("valid", (await Read(await zosia.OpenInvite(second))).GetProperty("state").GetString());
    }

    [Fact]
    public async Task An_owner_sees_who_can_be_invited_and_until_when_a_link_works()
    {
        await using var app = new TestApp(postgres);
        var (krysia, zosia) = (app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var (zosiaId, antekId, olaId, babciaId) = (
            await krysia.AddMember(familyId, "Zosia"), await krysia.AddMember(familyId, "Antek"),
            await krysia.AddMember(familyId, "Ola"), await krysia.AddMember(familyId, "Babcia"));
        await zosia.CreateAccount("zosia@example.com");
        await zosia.AcceptInvite(await krysia.Invite(familyId, zosiaId));
        await krysia.Invite(familyId, antekId);
        await krysia.Invite(familyId, olaId);
        await krysia.Delete(Invites(familyId, olaId));
        app.Clock.Advance(TimeSpan.FromDays(1));
        await krysia.Invite(familyId, babciaId);
        app.Clock.Advance(TimeSpan.FromDays(6) + TimeSpan.FromHours(1));

        var invitable = await Read(await krysia.Get($"/api/families/{familyId}/invites"));

        // In the order of the Family. Antek's link has expired by now and Ola's was revoked; only Babcia's works.
        Assert.Equal(
            [(antekId, null), (olaId, null), (babciaId, "2026-12-26T09:00:00+00:00")],
            invitable.EnumerateArray()
                .Select(i => (i.GetProperty("memberId").GetGuid(), i.GetProperty("activeUntil").GetString())));
    }

    [Fact]
    public async Task Somebody_with_an_account_cannot_be_invited()
    {
        await using var app = new TestApp(postgres);
        var krysia = app.NewDevice();
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var me = (await krysia.Me()).GetProperty("families")[0].GetProperty("member").GetProperty("id").GetGuid();

        Assert.Equal(HttpStatusCode.Conflict, (await krysia.Post(Invites(familyId, me))).StatusCode);
    }

    [Fact]
    public async Task Only_an_owner_makes_revokes_and_sees_invites()
    {
        await using var app = new TestApp(postgres);
        var (krysia, babcia) = (app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        await babcia.CreateAccount("babcia@example.com");
        await babcia.AcceptInvite(await krysia.Invite(familyId, await krysia.AddMember(familyId, "Babcia")));
        var zosia = await krysia.AddMember(familyId, "Zosia");
        var token = await krysia.Invite(familyId, zosia);

        Assert.Equal(HttpStatusCode.Forbidden, (await babcia.Post(Invites(familyId, zosia))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await babcia.Delete(Invites(familyId, zosia))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await babcia.Get($"/api/families/{familyId}/invites")).StatusCode);
        Assert.Equal("valid", (await Read(await babcia.OpenInvite(token))).GetProperty("state").GetString());
    }

    [Fact]
    public async Task Another_family_cannot_make_see_or_revoke_invites_of_this_one()
    {
        await using var app = new TestApp(postgres);
        var (krysia, jan) = (app.NewDevice(), app.NewDevice());
        var krysiasFamily = await krysia.CreateFamily("krysia@example.com");
        var zosia = await krysia.AddMember(krysiasFamily, "Zosia");
        var token = await krysia.Invite(krysiasFamily, zosia);
        var jansFamily = await jan.CreateFamily("jan@example.com", "Kowalscy");
        var ola = await jan.AddMember(jansFamily, "Ola");

        foreach (var url in (string[])
            [Invites(krysiasFamily, zosia), Invites(jansFamily, zosia), Invites(krysiasFamily, ola)])
        {
            Assert.Equal(HttpStatusCode.NotFound, (await jan.Post(url)).StatusCode);
        }

        Assert.Equal(HttpStatusCode.NotFound, (await jan.Delete(Invites(krysiasFamily, zosia))).StatusCode);
        await jan.Delete(Invites(jansFamily, zosia));
        Assert.Equal(HttpStatusCode.NotFound, (await jan.Get($"/api/families/{krysiasFamily}/invites")).StatusCode);
        var jansInvitable = await Read(await jan.Get($"/api/families/{jansFamily}/invites"));
        Assert.Equal([ola], jansInvitable.EnumerateArray().Select(i => i.GetProperty("memberId").GetGuid()));
        Assert.Equal("valid", (await Read(await jan.OpenInvite(token))).GetProperty("state").GetString());
    }

    [Fact]
    public async Task Joining_needs_an_account_but_reading_the_link_does_not()
    {
        await using var app = new TestApp(postgres);
        var (krysia, loggedOut, withoutConsent) = (app.NewDevice(), app.NewDevice(), app.NewDevice());
        var familyId = await krysia.CreateFamily("krysia@example.com");
        var zosia = await krysia.AddMember(familyId, "Zosia");
        var token = await krysia.Invite(familyId, zosia);
        await withoutConsent.LogIn("zosia@example.com");

        Assert.Equal(HttpStatusCode.Unauthorized, (await loggedOut.AcceptInvite(token)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await withoutConsent.AcceptInvite(token)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await loggedOut.Post(Invites(familyId, zosia))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await loggedOut.Get($"/api/families/{familyId}/invites")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await loggedOut.OpenInvite(token)).StatusCode);
        await withoutConsent.Post("/api/account", new { isAtLeast16 = true, consentsToHealthData = true });
        Assert.Equal(HttpStatusCode.NoContent, (await withoutConsent.AcceptInvite(token)).StatusCode);
    }

    private static string Invites(Guid familyId, Guid memberId) =>
        $"/api/families/{familyId}/members/{memberId}/invites";

    private static async Task<JsonElement> Read(HttpResponseMessage response, HttpStatusCode status = HttpStatusCode.OK)
    {
        Assert.Equal(status, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
    }
}
