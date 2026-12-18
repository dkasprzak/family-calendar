namespace FamilyCalendar.Api.Families;

public sealed class Family
{
    public const int MaxNameLength = 60;

    public Guid Id { get; init; } = Guid.CreateVersion7();

    public required string Name { get; set; }
}
