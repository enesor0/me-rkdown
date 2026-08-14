using MeRkdown.Domain.Entities;

namespace MeRkdown.Domain.Interfaces.Repositories;

public interface IFolderRepository
{
    Task<Folder?> GetByIdAsync(string id, CancellationToken ct = default);
    Task<IReadOnlyList<Folder>> GetAllAsync(CancellationToken ct = default);
    Task<IReadOnlyList<Folder>> GetSubFoldersAsync(string? parentId, CancellationToken ct = default);
    Task<int> GetCountAsync(CancellationToken ct = default);
    Task AddAsync(Folder folder, CancellationToken ct = default);
    Task UpdateAsync(Folder folder, CancellationToken ct = default);
    Task DeleteAsync(string id, CancellationToken ct = default);
    Task<bool> ExistsAsync(string id, CancellationToken ct = default);
}
