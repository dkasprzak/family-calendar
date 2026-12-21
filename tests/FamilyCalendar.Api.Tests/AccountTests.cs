using System.Net;
using FamilyCalendar.Api.Tests.Infrastructure;

namespace FamilyCalendar.Api.Tests;

public sealed class AccountTests(PostgresServer postgres)
{
    [Fact]
    public async Task Confirming_age_and_consent_creates_an_account_and_records_when()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.LogIn("krysia@example.com");
        app.Clock.Advance(TimeSpan.FromMinutes(3));

        var response = await device.Post("/api/account", new { isAtLeast16 = true, consentsToHealthData = true });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var me = await device.Me();
        Assert.Equal("familyNeeded", me.GetProperty("status").GetString());
        var expected = new DateTimeOffset(2026, 12, 18, 9, 3, 0, TimeSpan.Zero);
        Assert.Equal(expected, me.GetProperty("ageConfirmedAt").GetDateTimeOffset());
        Assert.Equal(expected, me.GetProperty("healthDataConsentAt").GetDateTimeOffset());
    }

    [Theory]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(null, null)]
    public async Task Both_confirmations_are_required(bool? isAtLeast16, bool? consentsToHealthData)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.LogIn("krysia@example.com");

        var response = await device.Post("/api/account", new { isAtLeast16, consentsToHealthData });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("consentNeeded", await device.Status());
    }

    [Fact]
    public async Task An_account_needs_a_confirmed_email()
    {
        await using var app = new TestApp(postgres);

        var response = await app.NewDevice()
            .Post("/api/account", new { isAtLeast16 = true, consentsToHealthData = true });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Logging_in_again_leads_to_the_same_account_without_asking_for_consent()
    {
        await using var app = new TestApp(postgres);
        await app.NewDevice().CreateAccount("krysia@example.com");
        var tablet = app.NewDevice();

        await tablet.LogIn("KRYSIA@example.com");

        Assert.Equal("familyNeeded", await tablet.Status());
    }

    [Fact]
    public async Task Consenting_on_two_devices_at_once_leads_to_one_account()
    {
        await using var app = new TestApp(postgres);
        var phone = app.NewDevice();
        var tablet = app.NewDevice();
        await phone.LogIn("krysia@example.com");
        await tablet.LogIn("krysia@example.com");

        var consents = new { isAtLeast16 = true, consentsToHealthData = true };
        var responses = await Task.WhenAll(phone.Post("/api/account", consents), tablet.Post("/api/account", consents));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.NoContent, r.StatusCode));
        await phone.Post("/api/families", new { id = Guid.NewGuid(), name = "Nowakowie", memberName = "Krysia" });
        Assert.Equal("ready", await tablet.Status());
    }

    [Fact]
    public async Task A_new_account_has_the_standard_text_size()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();

        await device.CreateAccount("krysia@example.com");

        Assert.Equal("standard", (await device.Me()).GetProperty("textSize").GetString());
    }

    [Fact]
    public async Task A_chosen_text_size_holds_on_every_device_of_the_account()
    {
        await using var app = new TestApp(postgres);
        var phone = app.NewDevice();
        await phone.CreateFamily("krysia@example.com");

        var response = await phone.Put("/api/account/text-size", new { textSize = "extraLarge" });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var tablet = app.NewDevice();
        await tablet.LogIn("krysia@example.com");
        Assert.Equal("extraLarge", (await tablet.Me()).GetProperty("textSize").GetString());
    }

    [Theory]
    [InlineData("huge")]
    [InlineData(null)]
    public async Task Only_the_four_text_sizes_can_be_chosen(string? textSize)
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.CreateAccount("krysia@example.com");

        var response = await device.Put("/api/account/text-size", new { textSize });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("standard", (await device.Me()).GetProperty("textSize").GetString());
    }

    [Fact]
    public async Task Choosing_a_text_size_needs_an_account()
    {
        await using var app = new TestApp(postgres);
        var device = app.NewDevice();
        await device.LogIn("krysia@example.com");

        var response = await device.Put("/api/account/text-size", new { textSize = "large" });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}
