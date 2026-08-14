namespace MeRkdown.Application.DTOs;

public record NoteDto
{
    public string Id { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
    public string? FolderId { get; init; }
    public List<string> Tags { get; init; } = new();
    public bool IsFavorite { get; init; }
    public bool IsPinned { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; init; }
    public int WordCount { get; init; }
    public int CharacterCount { get; init; }
    public int ReadingTimeMinutes { get; init; }
    public int LineCount { get; init; }
}

public record NoteSummaryDto
{
    public string Id { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    public string? FolderId { get; init; }
    public List<string> Tags { get; init; } = new();
    public bool IsFavorite { get; init; }
    public bool IsPinned { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; init; }
    public int WordCount { get; init; }
    public string Snippet { get; init; } = string.Empty;
}

public record CreateNoteDto(
    string Title,
    string Content = "",
    string? FolderId = null,
    List<string>? Tags = null
);

public record UpdateNoteDto(
    string Title,
    string Content,
    string? FolderId = null,
    List<string>? Tags = null,
    bool? IsFavorite = null,
    bool? IsPinned = null
);

public record FolderDto
{
    public string Id { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string? ParentId { get; init; }
    public string? Color { get; init; }
    public string? Icon { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; init; }
    public int NoteCount { get; init; }
}

public record FolderTreeDto
{
    public string Id { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string? ParentId { get; init; }
    public string? Color { get; init; }
    public string? Icon { get; init; }
    public List<FolderTreeDto> SubFolders { get; init; } = new();
    public List<NoteSummaryDto> Notes { get; init; } = new();
}

public record CreateFolderDto(
    string Name,
    string? ParentId = null,
    string? Color = null,
    string? Icon = null
);

public record UpdateFolderDto(
    string Name,
    string? ParentId = null,
    string? Color = null,
    string? Icon = null
);

public record SearchQueryDto(
    string? Query = null,
    string? Tag = null,
    string? FolderId = null,
    bool? OnlyFavorites = null
);

public record VaultStatsDto(
    int TotalNotes,
    int TotalFolders,
    int TotalWords,
    int TotalCharacters,
    List<string> Tags,
    DateTime LastSyncedAt,
    string VaultPath
);

public record MarkdownRenderResultDto(
    string Html,
    IReadOnlyList<Domain.Models.TableOfContentItem> TableOfContents,
    IReadOnlyList<string> Tags,
    IReadOnlyList<string> Wikilinks,
    Domain.ValueObjects.NoteStats Stats
);
