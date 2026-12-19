using FamilyCalendar.Api.Families;

namespace FamilyCalendar.Api.Events;

/// <summary>Says that an Event is the business of a Member. An Event without any concerns the whole Family.</summary>
public sealed class Concern
{
    /// <summary>The Family of both, which lets the database refuse a Member of another one.</summary>
    public required Guid FamilyId { get; init; }

    public required Guid EventId { get; init; }

    public required Guid MemberId { get; init; }

    public Member? Member { get; init; }
}
