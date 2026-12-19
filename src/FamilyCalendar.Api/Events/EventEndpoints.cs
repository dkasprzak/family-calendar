using System.Security.Claims;
using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Sessions;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FamilyCalendar.Api.Events;

public static class EventEndpoints
{
    /// <param name="Id">Chosen by the app, so that repeating a request whose answer got lost is harmless.</param>
    /// <param name="Concerns">Ids of Members; none means the whole Family.</param>
    private sealed record CreateEventBody(
        Guid? Id,
        Guid? FamilyId,
        string? Title,
        DateOnly? Date,
        TimeOnly? StartTime,
        TimeOnly? EndTime,
        string? Place,
        string? Note,
        IReadOnlyList<Guid>? Concerns);

    public static void MapEvents(this RouteGroupBuilder api)
    {
        api.MapGet("/events", GetEvents);
        api.MapPost("/events", CreateEvent);
    }

    /// <summary>Visible Events in the order they happen; all-day ones open their day.</summary>
    private static async Task<IResult> GetEvents(
        DateOnly? from, DateOnly? to, int? take, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        if (take < 1)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["take"] = ["Must be at least 1."] });
        }

        var events = db.EventsVisibleTo(principal.FindAccountId()!.Value);
        if (from is not null)
        {
            events = events.Where(e => e.Date >= from);
        }

        if (to is not null)
        {
            events = events.Where(e => e.Date <= to);
        }

        events = events.OrderBy(e => e.Date).ThenBy(e => e.StartTime != null).ThenBy(e => e.StartTime).ThenBy(e => e.Id);
        if (take is not null)
        {
            events = events.Take(take.Value);
        }

        return Results.Ok(await events.ToListAsync(ct));
    }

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
