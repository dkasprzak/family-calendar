using System.Security.Claims;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Sessions;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FamilyCalendar.Api.Events;

public static class EventEndpoints
{
    private static readonly TimeZoneInfo Warsaw = TimeZoneInfo.FindSystemTimeZoneById("Europe/Warsaw");

    /// <param name="Id">Chosen by the app, so that repeating a request whose answer got lost is harmless.</param>
    /// <param name="Concerns">Ids of Members; none means the whole Family.</param>
    private sealed record CreateEventBody(
        Guid? Id,
        Guid? FamilyId,
        string? Title,
        DateOnly? Date,
        DateOnly? EndDate,
        TimeOnly? StartTime,
        TimeOnly? EndTime,
        string? Place,
        string? Note,
        IReadOnlyList<Guid>? Concerns);

    public static void MapEvents(this RouteGroupBuilder api)
    {
        api.MapGet("/events", GetEvents);
        api.MapGet("/events/search", SearchEvents);
        api.MapPost("/events", CreateEvent);
    }

    /// <summary>Visible Events in the order they start; all-day ones open their day.</summary>
    /// <param name="from">Only Events that last on this day or later.</param>
    /// <param name="to">Only Events that start on this day or earlier.</param>
    /// <param name="startingFrom">Only Events that start on this day or later, so none that is under way.</param>
    private static async Task<IResult> GetEvents(
        DateOnly? from,
        DateOnly? to,
        DateOnly? startingFrom,
        int? take,
        ClaimsPrincipal principal,
        AppDbContext db,
        CancellationToken ct)
    {
        if (take < 1)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["take"] = ["Must be at least 1."] });
        }

        var events = db.EventsVisibleTo(principal.FindAccountId()!.Value);
        if (from is not null)
        {
            events = events.Where(e => (e.EndDate ?? e.Date) >= from);
        }

        if (startingFrom is not null)
        {
            events = events.Where(e => e.Date >= startingFrom);
        }

        if (to is not null)
        {
            events = events.Where(e => e.Date <= to);
        }

        events = InOrder(events);
        if (take is not null)
        {
            events = events.Take(take.Value);
        }

        return Results.Ok(await events.ToListAsync(ct));
    }

    /// <summary>
    /// Found Events that have not ended before today, the nearest first, and the past ones, the latest to end first.
    /// </summary>
    private static async Task<IResult> SearchEvents(
        string q, ClaimsPrincipal principal, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var accountId = principal.FindAccountId()!.Value;
        var events = await InOrder(db.EventsVisibleTo(accountId)).ToListAsync(ct);
        var members = await db.Members
            .Where(m => db.Members.Any(me => me.FamilyId == m.FamilyId && me.AccountId == accountId))
            .Select(m => new { m.FamilyId, m.Name })
            .ToListAsync(ct);
        var families = members.ToLookup(m => m.FamilyId, m => m.Name);

        var search = new EventSearch(q);
        var found = events
            .Where(e => search.Matches(e, e.Concerns.Count > 0 ? e.Concerns.Select(c => c.Name) : families[e.FamilyId]))
            .ToList();
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Warsaw).DateTime);
        return Results.Ok(new
        {
            Upcoming = found.Where(e => (e.EndDate ?? e.Date) >= today),
            // Stable, so that the hours of one day stay the latest first.
            Past = found.Where(e => (e.EndDate ?? e.Date) < today).Reverse().OrderByDescending(e => e.EndDate ?? e.Date),
        });
    }

    private static IQueryable<VisibleEvent> InOrder(IQueryable<VisibleEvent> events) =>
        events.OrderBy(e => e.Date).ThenBy(e => e.StartTime != null).ThenBy(e => e.StartTime).ThenBy(e => e.Id);

    private static async Task<IResult> CreateEvent(
        CreateEventBody body, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        var title = body.Title?.Trim() ?? "";
        var place = NullIfBlank(body.Place);
        var note = NullIfBlank(body.Note);
        var errors = new Dictionary<string, string[]>();
        if (body.Id is null || body.Id == Guid.Empty)
        {
            errors["id"] = ["Required."];
        }

        if (body.FamilyId is null)
        {
            errors["familyId"] = ["Required."];
        }

        if (title.Length is 0 or > Event.MaxTitleLength)
        {
            errors["title"] = [$"Must have 1 to {Event.MaxTitleLength} characters."];
        }

        if (body.Date is null)
        {
            errors["date"] = ["Required."];
        }

        var lastsDays = body.EndDate is not null && body.EndDate != body.Date;
        if (lastsDays && body.EndDate < body.Date)
        {
            errors["endDate"] = ["Must not be earlier than the date."];
        }
        else if (lastsDays && body.StartTime is not null)
        {
            errors["startTime"] = ["An event of several days takes whole days."];
        }

        if (body.EndTime is not null && (body.StartTime is null || body.EndTime <= body.StartTime))
        {
            errors["endTime"] = ["Must be later than the start time."];
        }

        if (place?.Length > Event.MaxPlaceLength)
        {
            errors["place"] = [$"Must have at most {Event.MaxPlaceLength} characters."];
        }

        if (note?.Length > Event.MaxNoteLength)
        {
            errors["note"] = [$"Must have at most {Event.MaxNoteLength} characters."];
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var accountId = principal.FindAccountId()!.Value;
        var author = await db.Members.AsNoTracking()
            .SingleOrDefaultAsync(m => m.FamilyId == body.FamilyId && m.AccountId == accountId, ct);
        if (author is null)
        {
            // The same answer whether the Family belongs to somebody else or does not exist.
            return Results.Problem(statusCode: StatusCodes.Status404NotFound);
        }

        var concerned = (body.Concerns ?? []).Distinct().ToList();
        if (await db.Members.CountAsync(m => m.FamilyId == author.FamilyId && concerned.Contains(m.Id), ct)
            != concerned.Count)
        {
            // The same answer whether such a Member belongs to another Family or does not exist.
            return Results.ValidationProblem(
                new Dictionary<string, string[]> { ["concerns"] = ["Must be Members of the Family."] });
        }

        var newEvent = new Event
        {
            Id = body.Id!.Value,
            FamilyId = author.FamilyId,
            AuthorId = author.Id,
            Title = title,
            Date = body.Date!.Value,
            EndDate = body.EndDate == body.Date ? null : body.EndDate,
            StartTime = body.StartTime,
            EndTime = body.EndTime,
            Place = place,
            Note = note,
            Concerns =
            [
                .. concerned.Select(memberId => new Concern
                {
                    FamilyId = author.FamilyId,
                    EventId = body.Id.Value,
                    MemberId = memberId,
                }),
            ],
        };
        db.Events.Add(newEvent);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            // An earlier attempt worked after all. Its Author may have corrected something before trying again.
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var updated = await db.Events
                .Where(existing => existing.Id == newEvent.Id && existing.AuthorId == author.Id)
                .ExecuteUpdateAsync(
                    set => set
                        .SetProperty(existing => existing.Title, newEvent.Title)
                        .SetProperty(existing => existing.Date, newEvent.Date)
                        .SetProperty(existing => existing.EndDate, newEvent.EndDate)
                        .SetProperty(existing => existing.StartTime, newEvent.StartTime)
                        .SetProperty(existing => existing.EndTime, newEvent.EndTime)
                        .SetProperty(existing => existing.Place, newEvent.Place)
                        .SetProperty(existing => existing.Note, newEvent.Note),
                    ct);
            if (updated == 0)
            {
                return Results.Problem(statusCode: StatusCodes.Status409Conflict);
            }

            await db.Concerns.Where(c => c.EventId == newEvent.Id).ExecuteDeleteAsync(ct);
            db.ChangeTracker.Clear();
            db.Concerns.AddRange(newEvent.Concerns);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }

        return Results.Created((string?)null, new { newEvent.Id });
    }

    private static string? NullIfBlank(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
