using MeRkdown.Application.DTOs;

namespace MeRkdown.Application.Interfaces;

public interface INoteService
{
    Task<NoteDto> CreateNoteAsync(CreateNoteDto dto, CancellationToken ct = default);
    Task<NoteDto?> GetNoteByIdAsync(string id, CancellationToken ct = default);
    Task<IReadOnlyList<NoteSummaryDto>> GetAllNotesAsync(CancellationToken ct = default);
    Task<IReadOnlyList<NoteSummaryDto>> GetNotesByFolderIdAsync(string? folderId, CancellationToken ct = default);
    Task<IReadOnlyList<NoteSummaryDto>> GetFavoriteNotesAsync(CancellationToken ct = default);
    Task<IReadOnlyList<NoteSummaryDto>> GetPinnedNotesAsync(CancellationToken ct = default);
    Task<IReadOnlyList<NoteSummaryDto>> SearchNotesAsync(SearchQueryDto query, CancellationToken ct = default);
    Task<IReadOnlyList<string>> GetAllTagsAsync(CancellationToken ct = default);
    Task<NoteDto> UpdateNoteAsync(string id, UpdateNoteDto dto, CancellationToken ct = default);
    Task DeleteNoteAsync(string id, CancellationToken ct = default);
    Task<NoteDto> ToggleFavoriteAsync(string id, CancellationToken ct = default);
    Task<NoteDto> TogglePinAsync(string id, CancellationToken ct = default);
    Task<NoteDto> MoveNoteAsync(string id, string? newFolderId, CancellationToken ct = default);
    MarkdownRenderResultDto RenderMarkdown(string markdown);
    Task<NoteDto> GetOrCreateDailyNoteAsync(DateTime? date = null, CancellationToken ct = default);
    Task<IReadOnlyList<NoteSnapshotDto>> GetSnapshotsAsync(string noteId, CancellationToken ct = default);
    Task<NoteDto> RestoreSnapshotAsync(string noteId, string snapshotId, CancellationToken ct = default);
}
