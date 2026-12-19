using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Email;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Time.Testing;

namespace FamilyCalendar.Api.Tests.Infrastructure;

/// <summary>
/// The whole API on its own database. Only the clock and outgoing email are replaced.
/// </summary>
public sealed class TestApp(PostgresServer postgres, Dictionary<string, string>? settings = null)
    : WebApplicationFactory<Program>
{
    public FakeTimeProvider Clock { get; } = new(new DateTimeOffset(2026, 12, 18, 9, 0, 0, TimeSpan.Zero));

    public FakeEmailSender Emails { get; } = new();

    /// <summary>A separate device: it has its own cookies.</summary>
    public TestDevice NewDevice() => new(this, CreateClient());

    /// <summary>Lets a person into a Family as one of its Members, which the API cannot do before Invites exist.</summary>
    public async Task AttachAccount(string email, Guid memberId)
    {
        await using var scope = Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var account = await db.Accounts.SingleAsync(a => a.Email == email);
        var member = await db.Members.SingleAsync(m => m.Id == memberId);
        member.AccountId = account.Id;
        await db.SaveChangesAsync();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("ConnectionStrings:Database", postgres.NewDatabase());
        builder.UseSetting("App:PublicUrl", "http://localhost:8080");
        // Every test starts with a database that does not exist yet, which EF logs as an error.
        builder.UseSetting("Logging:LogLevel:Microsoft.EntityFrameworkCore.Database.Connection", "None");
        foreach (var (key, value) in settings ?? [])
        {
            builder.UseSetting(key, value);
        }

        builder.ConfigureTestServices(services =>
        {
            services.Replace(ServiceDescriptor.Singleton<TimeProvider>(Clock));
            services.Replace(ServiceDescriptor.Singleton<IEmailSender>(Emails));
        });
    }
}
