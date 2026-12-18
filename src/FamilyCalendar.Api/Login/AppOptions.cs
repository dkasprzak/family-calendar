using System.ComponentModel.DataAnnotations;

namespace FamilyCalendar.Api.Login;

public sealed class AppOptions
{
    /// <summary>The address people open the app at; login links point there.</summary>
    [Required, Url]
    public string PublicUrl { get; set; } = "";
}
