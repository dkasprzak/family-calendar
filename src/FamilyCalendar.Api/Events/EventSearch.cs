using System.Globalization;
using System.Text;

namespace FamilyCalendar.Api.Events;

/// <summary>Finds Events by the beginnings of words in their title, place, month and the names of the people.</summary>
public sealed class EventSearch
{
    /// <summary>
    /// The forms in which somebody may type a month. "Maja" is missing on purpose: it is a common name,
    /// and whoever types it must not get everything that happens in May.
    /// </summary>
    private static readonly string[][] Months =
    [
        .. new[]
        {
            "styczeń stycznia styczniu", "luty lutego lutym", "marzec marca marcu", "kwiecień kwietnia kwietniu",
            "maj maju", "czerwiec czerwca czerwcu", "lipiec lipca lipcu", "sierpień sierpnia sierpniu",
            "wrzesień września wrześniu", "październik października październiku", "listopad listopada listopadzie",
            "grudzień grudnia grudniu",
        }.Select(WordsOf),
    ];

    /// <summary>For each word of the query, the patterns of which an Event must have at least one.</summary>
    private readonly string[][] _wanted;

    public EventSearch(string query) =>
        _wanted = [.. WordsOf(query).Select(word => (string[])[$"{word}*", .. EverydayWords.MeantBy(word)])];

    /// <param name="found">An Event as its reader sees it, so that hidden fields cannot be found.</param>
    /// <param name="people">The names of everybody whom the Event concerns.</param>
    public bool Matches(VisibleEvent found, IEnumerable<string> people)
    {
        // All of no words would match everything.
        if (_wanted.Length == 0)
        {
            return false;
        }

        string[] words =
        [
            .. WordsOf(found.Title), .. WordsOf(found.Place ?? ""), .. people.SelectMany(WordsOf),
            .. Months[found.Date.Month - 1],
        ];
        return _wanted.All(patterns => patterns.Any(p => words.Any(word => EverydayWords.Fits(word, p))));
    }

    /// <summary>Words in small letters without marks: "Łąka, 3" is "laka" and "3".</summary>
    private static string[] WordsOf(string text)
    {
        var plain = new StringBuilder(text.Length);
        foreach (var character in text.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(character) == UnicodeCategory.NonSpacingMark)
            {
                continue;
            }

            // Unicode does not see "ł" as an "l" with a mark.
            plain.Append(char.ToLowerInvariant(character) switch
            {
                'ł' => 'l',
                var letter when char.IsLetterOrDigit(letter) => letter,
                _ => ' ',
            });
        }

        return plain.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries);
    }
}
