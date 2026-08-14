namespace MeRkdown.Domain.Entities;

public class NoteSnapshot
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string NoteId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public int WordCount { get; set; } = 0;

    public NoteSnapshot() { }

    public NoteSnapshot(string noteId, string title, string content, int wordCount)
    {
        Id = Guid.NewGuid().ToString();
        NoteId = noteId;
        Title = title;
        Content = content;
        CreatedAt = DateTime.UtcNow;
        WordCount = wordCount;
    }
}
