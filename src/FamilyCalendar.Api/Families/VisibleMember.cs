using System.Text.Json.Serialization;

namespace FamilyCalendar.Api.Families;

/// <summary>A Member as the rest of their Family sees them.</summary>
public sealed class VisibleMember
{
    private static readonly int ColorCount = Enum.GetValues<MemberColor>().Length;

    public required Guid Id { get; init; }

    public required string Name { get; init; }

    [JsonIgnore]
    public int Position { get; init; }

    /// <summary>In a Family with more people than colors they repeat; the name always tells people apart.</summary>
    public MemberColor Color => (MemberColor)(Position % ColorCount);
}
