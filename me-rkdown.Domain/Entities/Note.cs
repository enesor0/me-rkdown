using MeRkdown.Domain.Exceptions;
using MeRkdown.Domain.ValueObjects;

namespace MeRkdown.Domain.Entities;

public class Note
{
    public string Id { get; private set; }
    public string Title { get; private set; }
    public string Content { get; private set; }
    public string? FolderId { get; private set; }
    public List<string> Tags { get; private set; } = new();
    public bool IsFavorite { get; private set; }
    public bool IsPinned { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }
    public NoteStats Stats { get; private set; }

    // EF / Dapper constructor
    private Note()
    {
        Id = Guid.NewGuid().ToString("N");
        Title = "Untitled Note";
        Content = string.Empty;
        CreatedAt = DateTime.UtcNow;
        UpdatedAt = DateTime.UtcNow;
        Stats = NoteStats.Empty;
    }

    public Note(
        string title,
        string content = "",
        string? folderId = null,
        IEnumerable<string>? tags = null,
        string? id = null,
        DateTime? createdAt = null,
        DateTime? updatedAt = null,
        bool isFavorite = false,
        bool isPinned = false)
    {
        if (string.IsNullOrWhiteSpace(title))
            throw new ValidationException("Note title cannot be empty.");

        Id = id ?? Guid.NewGuid().ToString("N");
        Title = title.Trim();
        Content = content ?? string.Empty;
        FolderId = folderId;
        CreatedAt = createdAt ?? DateTime.UtcNow;
        UpdatedAt = updatedAt ?? DateTime.UtcNow;
        IsFavorite = isFavorite;
        IsPinned = isPinned;

        if (tags != null)
        {
            Tags = tags.Where(t => !string.IsNullOrWhiteSpace(t)).Select(t => t.Trim().ToLowerInvariant().TrimStart('#')).Distinct().ToList();
        }

        Stats = NoteStats.FromText(Content);
    }

    public void UpdateContent(string newContent)
    {
        Content = newContent ?? string.Empty;
        UpdatedAt = DateTime.UtcNow;
        Stats = NoteStats.FromText(Content);
    }

    public void Rename(string newTitle)
    {
        if (string.IsNullOrWhiteSpace(newTitle))
            throw new ValidationException("Note title cannot be empty.");

        Title = newTitle.Trim();
        UpdatedAt = DateTime.UtcNow;
    }

    public void MoveToFolder(string? newFolderId)
    {
        FolderId = newFolderId;
        UpdatedAt = DateTime.UtcNow;
    }

    public void SetTags(IEnumerable<string> tags)
    {
        Tags = tags.Where(t => !string.IsNullOrWhiteSpace(t))
                   .Select(t => t.Trim().ToLowerInvariant().TrimStart('#'))
                   .Distinct()
                   .ToList();
        UpdatedAt = DateTime.UtcNow;
    }

    public void AddTag(string tag)
    {
        if (string.IsNullOrWhiteSpace(tag)) return;
        var cleanTag = tag.Trim().ToLowerInvariant().TrimStart('#');
        if (!Tags.Contains(cleanTag))
        {
            Tags.Add(cleanTag);
            UpdatedAt = DateTime.UtcNow;
        }
    }

    public void RemoveTag(string tag)
    {
        if (string.IsNullOrWhiteSpace(tag)) return;
        var cleanTag = tag.Trim().ToLowerInvariant().TrimStart('#');
        if (Tags.Remove(cleanTag))
        {
            UpdatedAt = DateTime.UtcNow;
        }
    }

    public void ToggleFavorite()
    {
        IsFavorite = !IsFavorite;
        UpdatedAt = DateTime.UtcNow;
    }

    public void SetFavorite(bool isFavorite)
    {
        IsFavorite = isFavorite;
        UpdatedAt = DateTime.UtcNow;
    }

    public void TogglePin()
    {
        IsPinned = !IsPinned;
        UpdatedAt = DateTime.UtcNow;
    }

    public void SetPinned(bool isPinned)
    {
        IsPinned = isPinned;
        UpdatedAt = DateTime.UtcNow;
    }

    public static Note Create(string title, string content = "", string? folderId = null, IEnumerable<string>? tags = null)
    {
        return new Note(title, content, folderId, tags);
    }
}
