using MeRkdown.Domain.Entities;

namespace MeRkdown.Domain.Interfaces.Repositories;

public interface INoteRepository
{
    Task<Note?> GetByIdAsync(string id, CancellationToken ct = default);
    Task<IReadOnlyList<Note>> GetAllAsync(CancellationToken ct = default);
    Task<IReadOnlyList<Note>> GetByFolderIdAsync(string? folderId, CancellationToken ct = default);
    Task<IReadOnlyList<Note>> GetFavoritesAsync(CancellationToken ct = default);
    Task<IReadOnlyList<Note>> GetPinnedAsync(CancellationToken ct = default);
    Task<IReadOnlyList<Note>> SearchAsync(string query, string? tag = null, string? folderId = null, CancellationToken ct = default);
    Task<IReadOnlyList<string>> GetAllTagsAsync(CancellationToken ct = default);
    Task<int> GetCountAsync(CancellationToken ct = default);
    Task<int> GetTotalWordsAsync(CancellationToken ct = default);
    Task AddAsync(Note note, CancellationToken ct = default);
    Task UpdateAsync(Note note, CancellationToken ct = default);
    Task DeleteAsync(string id, CancellationToken ct = default);
    Task<bool> ExistsAsync(string id, CancellationToken ct = default);
}
