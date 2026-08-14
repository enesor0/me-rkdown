namespace MeRkdown.Domain.ValueObjects;

public record NoteStats
{
    public int WordCount { get; init; }
    public int CharacterCount { get; init; }
    public int ReadingTimeMinutes { get; init; }
    public int LineCount { get; init; }

    public static NoteStats Empty => new()
    {
        WordCount = 0,
        CharacterCount = 0,
        ReadingTimeMinutes = 0,
        LineCount = 0
    };

    public static NoteStats FromText(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
            return Empty;

        var characters = text.Length;
        var words = text.Split(new[] { ' ', '\r', '\n', '\t' }, StringSplitOptions.RemoveEmptyEntries).Length;
        var lines = text.Split('\n').Length;
        var readingTime = (int)Math.Ceiling(words / 200.0); // Average 200 wpm

        return new NoteStats
        {
            WordCount = words,
            CharacterCount = characters,
            ReadingTimeMinutes = Math.Max(1, readingTime),
            LineCount = lines
        };
    }
}
