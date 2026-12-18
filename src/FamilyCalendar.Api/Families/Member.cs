namespace FamilyCalendar.Api.Families;

public enum MemberRole
{
    Member,
    Owner,
}

/// <summary>A person in one Family, with or without an Account.</summary>
public sealed class Member
{
    public const int MaxNameLength = 40;

    public Guid Id { get; init; } = Guid.CreateVersion7();

    public required Guid FamilyId { get; init; }

    public Guid? AccountId { get; set; }

    public required string Name { get; set; }

    public required MemberRole Role { get; set; }
}
