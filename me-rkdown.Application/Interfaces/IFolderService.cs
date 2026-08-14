using MeRkdown.Application.DTOs;

namespace MeRkdown.Application.Interfaces;

public interface IFolderService
{
    Task<FolderDto> CreateFolderAsync(CreateFolderDto dto, CancellationToken ct = default);
    Task<FolderDto?> GetFolderByIdAsync(string id, CancellationToken ct = default);
    Task<IReadOnlyList<FolderDto>> GetAllFoldersAsync(CancellationToken ct = default);
    Task<IReadOnlyList<FolderTreeDto>> GetFolderTreeAsync(CancellationToken ct = default);
    Task<FolderDto> UpdateFolderAsync(string id, UpdateFolderDto dto, CancellationToken ct = default);
    Task DeleteFolderAsync(string id, CancellationToken ct = default);
}
