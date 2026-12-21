namespace FamilyCalendar.Api.Events;

/// <summary>
/// Something that happens in exactly one Family. Its date and hours are what a clock in Warsaw shows,
/// not moments in time, so 10:00 stays 10:00 whatever happens to the clocks.
/// </summary>
public sealed class Event
{
    public const int MaxTitleLength = 100;
    public const int MaxPlaceLength = 200;
    public const int MaxNoteLength = 1000;

    public required Guid Id { get; init; }

    public required Guid FamilyId { get; init; }

    /// <summary>The Member who created the Event.</summary>
    public required Guid AuthorId { get; init; }

    public required string Title { get; set; }

    /// <summary>The first day.</summary>
    public required DateOnly Date { get; set; }

    /// <summary>The last day of an Event that lasts several days, which then has no hours; null means one day.</summary>
    public DateOnly? EndDate { get; set; }

    /// <summary>Null means the whole day.</summary>
    public TimeOnly? StartTime { get; set; }

    public TimeOnly? EndTime { get; set; }

    public string? Place { get; set; }

    public string? Note { get; set; }

    public List<Concern> Concerns { get; init; } = [];
}
