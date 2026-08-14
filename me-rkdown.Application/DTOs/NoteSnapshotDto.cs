namespace MeRkdown.Application.DTOs;

public record NoteSnapshotDto(
    string Id,
    string NoteId,
    string Title,
    string Content,
    DateTime CreatedAt,
    int WordCount
);
