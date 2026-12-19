using System.Text.Json.Serialization;

namespace FamilyCalendar.Api.Families;

/// <summary>A Member as the rest of their Family sees them.</summary>
public sealed record VisibleMember(Guid Id, string Name, [property: JsonIgnore] int Position)
{
    private static readonly int ColorCount = Enum.GetValues<MemberColor>().Length;

    /// <summary>In a Family with more people than colors they repeat; the name always tells people apart.</summary>
    public MemberColor Color => (MemberColor)(Position % ColorCount);
}
