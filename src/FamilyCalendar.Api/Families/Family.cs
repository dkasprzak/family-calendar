namespace FamilyCalendar.Api.Families;

public sealed class Family
{
    public const int MaxNameLength = 60;

    public required Guid Id { get; init; }

    public required string Name { get; set; }
}
