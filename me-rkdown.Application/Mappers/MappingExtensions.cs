using MeRkdown.Application.DTOs;
using MeRkdown.Domain.Entities;

namespace MeRkdown.Application.Mappers;

public static class MappingExtensions
{
    public static NoteDto ToDto(this Note note)
    {
        return new NoteDto
        {
            Id = note.Id,
            Title = note.Title,
            Content = note.Content,
            FolderId = note.FolderId,
            Tags = new List<string>(note.Tags),
            IsFavorite = note.IsFavorite,
            IsPinned = note.IsPinned,
            CreatedAt = note.CreatedAt,
            UpdatedAt = note.UpdatedAt,
            WordCount = note.Stats.WordCount,
            CharacterCount = note.Stats.CharacterCount,
            ReadingTimeMinutes = note.Stats.ReadingTimeMinutes,
            LineCount = note.Stats.LineCount
        };
    }

    public static NoteSummaryDto ToSummaryDto(this Note note)
    {
        var snippet = note.Content.Length > 120 
            ? string.Concat(note.Content.AsSpan(0, 120), "...") 
            : note.Content;

        // Clean out markdown symbols for snippet
        snippet = snippet.Replace("#", "").Replace("*", "").Replace("`", "").Replace("[", "").Replace("]", "").Replace("\r\n", " ").Replace("\n", " ").Trim();

        return new NoteSummaryDto
        {
            Id = note.Id,
            Title = note.Title,
            FolderId = note.FolderId,
            Tags = new List<string>(note.Tags),
            IsFavorite = note.IsFavorite,
            IsPinned = note.IsPinned,
            CreatedAt = note.CreatedAt,
            UpdatedAt = note.UpdatedAt,
            WordCount = note.Stats.WordCount,
            Snippet = snippet
        };
    }

    public static FolderDto ToDto(this Folder folder, int noteCount = 0)
    {
        return new FolderDto
        {
            Id = folder.Id,
            Name = folder.Name,
            ParentId = folder.ParentId,
            Color = folder.Color,
            Icon = folder.Icon,
            CreatedAt = folder.CreatedAt,
            UpdatedAt = folder.UpdatedAt,
            NoteCount = noteCount
        };
    }
}
