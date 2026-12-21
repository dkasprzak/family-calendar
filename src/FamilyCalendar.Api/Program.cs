using FamilyCalendar.Api;
using FamilyCalendar.Api.Accounts;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Email;
using FamilyCalendar.Api.Events;
using FamilyCalendar.Api.Families;
using FamilyCalendar.Api.Login;
using FamilyCalendar.Api.Sessions;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(
    (services, db) => db.UseNpgsql(services.GetRequiredService<IConfiguration>().GetConnectionString("Database")));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<IEmailSender, SmtpEmailSender>();
builder.Services.AddOptions<SmtpOptions>().BindConfiguration("Smtp").ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<AppOptions>().BindConfiguration("App").ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddScoped<LoginService>();
builder.Services.AddScoped<SessionStore>();
builder.Services.AddNetworkRateLimit();
builder.Services.AddProblemDetails();
// In Development a request that cannot be read would otherwise answer 500 instead of 400.
builder.Services.Configure<RouteHandlerOptions>(routes => routes.ThrowOnBadRequest = false);
builder.Services.ConfigureHttpJsonOptions(
    json => json.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase)));

builder.Services.AddAuthentication(SessionAuthentication.SchemeName)
    .AddScheme<AuthenticationSchemeOptions, SessionAuthentication>(SessionAuthentication.SchemeName, null);
builder.Services.AddAuthorizationBuilder()
    .AddPolicy(SessionPolicies.ConfirmedEmail, policy => policy.RequireClaim(SessionClaims.Email))
    .SetDefaultPolicy(new AuthorizationPolicyBuilder().RequireClaim(SessionClaims.AccountId).Build());

var app = builder.Build();

await using (var scope = app.Services.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseWebAppFiles();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

// Everything under /api needs an Account unless an endpoint says otherwise.
var api = app.MapGroup("/api").RequireAuthorization();
api.MapLogin();
api.MapAccount();
api.MapFamilies();
api.MapMembers();
api.MapInvites();
api.MapEvents();
app.MapCreateAccount();

app.MapWebApp();

app.Run();

public partial class Program;
