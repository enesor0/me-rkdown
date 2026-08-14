using MeRkdown.Application.DTOs;
using MeRkdown.Application.Interfaces;
using MeRkdown.Application.Mappers;
using MeRkdown.Domain.Entities;
using MeRkdown.Domain.Exceptions;
using MeRkdown.Domain.Interfaces.Repositories;

namespace MeRkdown.Application.Services;

public class FolderService : IFolderService
{
    private readonly IFolderRepository _folderRepository;
    private readonly INoteRepository _noteRepository;

    public FolderService(IFolderRepository folderRepository, INoteRepository noteRepository)
    {
        _folderRepository = folderRepository;
        _noteRepository = noteRepository;
    }

    public async Task<FolderDto> CreateFolderAsync(CreateFolderDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            throw new ValidationException("Folder name cannot be empty.");

        if (!string.IsNullOrEmpty(dto.ParentId))
        {
            var parentExists = await _folderRepository.ExistsAsync(dto.ParentId, ct);
            if (!parentExists)
                throw new EntityNotFoundException("Parent Folder", dto.ParentId);
        }

        var folder = Folder.Create(dto.Name, dto.ParentId, dto.Color, dto.Icon);
        await _folderRepository.AddAsync(folder, ct);

        return folder.ToDto(0);
    }

    public async Task<FolderDto?> GetFolderByIdAsync(string id, CancellationToken ct = default)
    {
        var folder = await _folderRepository.GetByIdAsync(id, ct);
        if (folder == null) return null;

        var notes = await _noteRepository.GetByFolderIdAsync(id, ct);
        return folder.ToDto(notes.Count);
    }

    public async Task<IReadOnlyList<FolderDto>> GetAllFoldersAsync(CancellationToken ct = default)
    {
        var folders = await _folderRepository.GetAllAsync(ct);
        var notes = await _noteRepository.GetAllAsync(ct);

        var noteCountByFolder = notes
            .Where(n => n.FolderId != null)
            .GroupBy(n => n.FolderId!)
            .ToDictionary(g => g.Key, g => g.Count());

        return folders.Select(f => f.ToDto(noteCountByFolder.GetValueOrDefault(f.Id, 0))).ToList();
    }

    public async Task<IReadOnlyList<FolderTreeDto>> GetFolderTreeAsync(CancellationToken ct = default)
    {
        var allFolders = await _folderRepository.GetAllAsync(ct);
        var allNotes = await _noteRepository.GetAllAsync(ct);

        var notesByFolder = allNotes.GroupBy(n => n.FolderId ?? string.Empty)
            .ToDictionary(g => g.Key, g => g.Select(n => n.ToSummaryDto()).ToList());

        List<FolderTreeDto> BuildTree(string? parentId)
        {
            return allFolders
                .Where(f => f.ParentId == parentId)
                .OrderBy(f => f.Name)
                .Select(f => new FolderTreeDto
                {
                    Id = f.Id,
                    Name = f.Name,
                    ParentId = f.ParentId,
                    Color = f.Color,
                    Icon = f.Icon,
                    SubFolders = BuildTree(f.Id),
                    Notes = notesByFolder.GetValueOrDefault(f.Id) ?? new List<NoteSummaryDto>()
                })
                .ToList();
        }

        return BuildTree(null);
    }

    public async Task<FolderDto> UpdateFolderAsync(string id, UpdateFolderDto dto, CancellationToken ct = default)
    {
        var folder = await _folderRepository.GetByIdAsync(id, ct);
        if (folder == null)
            throw new EntityNotFoundException("Folder", id);

        folder.Rename(dto.Name);

        if (dto.ParentId != folder.ParentId)
        {
            if (!string.IsNullOrEmpty(dto.ParentId))
            {
                var parentExists = await _folderRepository.ExistsAsync(dto.ParentId, ct);
                if (!parentExists)
                    throw new EntityNotFoundException("Parent Folder", dto.ParentId);
            }
            folder.MoveToParent(dto.ParentId);
        }

        if (dto.Color != null)
            folder.SetColor(dto.Color);

        if (dto.Icon != null)
            folder.SetIcon(dto.Icon);

        await _folderRepository.UpdateAsync(folder, ct);

        var notes = await _noteRepository.GetByFolderIdAsync(id, ct);
        return folder.ToDto(notes.Count);
    }

    public async Task DeleteFolderAsync(string id, CancellationToken ct = default)
    {
        var exists = await _folderRepository.ExistsAsync(id, ct);
        if (!exists)
            throw new EntityNotFoundException("Folder", id);

        // Delete folder (notes in folder will be moved to root or deleted based on DB cascades)
        await _folderRepository.DeleteAsync(id, ct);
    }
}
