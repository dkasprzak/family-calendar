namespace FamilyCalendar.Api.Events;

/// <summary>
/// The one dictionary of what people mean by everyday words, so that "lekarz" finds "Kardiolog, dr Nowak".
/// Written in small letters without Polish marks. A star stands for any ending: "dentyst*" covers "dentysty".
/// </summary>
public static class EverydayWords
{
    /// <param name="Asked">The words somebody types.</param>
    /// <param name="Meant">The words in an Event that answer them.</param>
    private sealed record Meaning(string[] Asked, string[] Meant);

    private static readonly string[] Dentist =
        ["dentyst*", "stomatolog*", "ortodon*", "protetyk*", "zab", "zeba", "zeby", "zebow"];

    private static readonly string[] EyeDoctor = ["okulist*", "optometr*", "wzrok*"];

    private static readonly string[] Examination =
    [
        "badani*", "krwi", "morfologi*", "cytologi*", "mammografi*", "kolonoskopi*", "gastroskopi*", "tomografi*",
        "rezonans*", "rentgen*", "przeswietleni*", "usg", "rtg", "ekg", "eeg",
    ];

    private static readonly string[] Doctor =
    [
        "lekarz*", "lekark*", "doktor*", "dr", "pediatr*", "internist*", "kardiolog*", "alergolog*", "dermatolog*",
        "diabetolog*", "endokrynolog*", "gastrolog*", "gastroenterolog*", "geriatr*", "ginekolog*", "hematolog*", "laryngolog*",
        "nefrolog*", "neurolog*", "onkolog*", "ortoped*", "pulmonolog*", "reumatolog*", "urolog*", "chirurg*",
        "neurochirurg*", "psychiatr*", "psycholog*", "fizjoterap*", "rehabilitac*", "szczepieni*", "przychodni*", "poradni*",
        "szpital", "szpitala", "szpitalu",
    ];

    private static readonly Meaning[] Meanings =
    [
        new(["lekarz*", "lekark*", "doktor*"], [.. Doctor, .. Dentist, .. EyeDoctor, .. Examination]),
        new(["dentyst*", "stomatolog*"], Dentist),
        new(["okulist*"], EyeDoctor),
        new(["badani*"], Examination),
    ];

    private static readonly string[] Known = [.. Meanings.SelectMany(meaning => meaning.Meant).Distinct()];

    /// <summary>Below this a word being typed could still become anything.</summary>
    private const int MinUnfinishedLength = 3;

    /// <summary>Patterns, for <see cref="Fits"/>, of the words that somebody typing this one may mean.</summary>
    public static IEnumerable<string> MeantBy(string typed) =>
    [
        .. from meaning in Meanings
           where meaning.Asked.Any(asked => Fits(typed, asked) || IsUnfinished(typed, asked))
           from meant in meaning.Meant
           select meant,
        // A known word in another form: "kardiologa" means "kardiolog*".
        .. Known.Where(known => Fits(typed, known)),
    ];

    public static bool Fits(string word, string pattern) =>
        pattern.EndsWith('*') ? word.StartsWith(pattern[..^1], StringComparison.Ordinal) : word == pattern;

    private static bool IsUnfinished(string typed, string asked) =>
        typed.Length >= MinUnfinishedLength && asked.StartsWith(typed, StringComparison.Ordinal);
}
