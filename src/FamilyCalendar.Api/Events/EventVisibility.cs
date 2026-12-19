using FamilyCalendar.Api.Data;
using FamilyCalendar.Api.Families;

namespace FamilyCalendar.Api.Events;

/// <summary>As much of an Event as one Account may see.</summary>
public sealed class VisibleEvent
{
    public required Guid Id { get; init; }

    public required Guid FamilyId { get; init; }

    public required string Title { get; init; }

    public required DateOnly Date { get; init; }

    public required TimeOnly? StartTime { get; init; }

    public required TimeOnly? EndTime { get; init; }

    public required string? Place { get; init; }

    public required string? Note { get; init; }

    /// <summary>Empty means the whole Family.</summary>
    public required IReadOnlyList<VisibleMember> Concerns { get; init; }
}

/// <summary>
/// The one rule that decides what an Account sees (ADR-0001). Everything that shows Events reads them from here,
/// never from <see cref="AppDbContext.Events"/>.
/// </summary>
public static class EventVisibility
{
    public static IQueryable<VisibleEvent> EventsVisibleTo(this AppDbContext db, Guid accountId) =>
        from e in db.Events
        where db.Members.Any(m => m.FamilyId == e.FamilyId && m.AccountId == accountId)
        select new VisibleEvent
        {
            Id = e.Id,
            FamilyId = e.FamilyId,
            Title = e.Title,
            Date = e.Date,
            StartTime = e.StartTime,
            EndTime = e.EndTime,
            Place = e.Place,
            Note = e.Note,
            Concerns = e.Concerns
                .OrderBy(c => c.Member!.Position)
                .Select(c => new VisibleMember
                {
                    Id = c.Member!.Id,
                    Name = c.Member.Name,
                    Position = c.Member.Position,
                })
                .ToList(),
        };
}
