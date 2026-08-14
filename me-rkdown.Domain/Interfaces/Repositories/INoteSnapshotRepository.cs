using MeRkdown.Domain.Entities;

namespace MeRkdown.Domain.Interfaces.Repositories;

public interface INoteSnapshotRepository
{
    Task<NoteSnapshot?> GetByIdAsync(string id, CancellationToken ct = default);
    Task<IReadOnlyList<NoteSnapshot>> GetByNoteIdAsync(string noteId, int limit = 25, CancellationToken ct = default);
    Task AddAsync(NoteSnapshot snapshot, CancellationToken ct = default);
    Task DeleteOlderThanAsync(string noteId, int keepCount = 20, CancellationToken ct = default);
}
