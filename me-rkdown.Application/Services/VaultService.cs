using MeRkdown.Application.DTOs;
using MeRkdown.Application.Interfaces;
using MeRkdown.Domain.Exceptions;
using MeRkdown.Domain.Interfaces.Repositories;
using MeRkdown.Domain.Interfaces.Services;

namespace MeRkdown.Application.Services;

public class VaultService : IVaultService
{
    private readonly INoteRepository _noteRepository;
    private readonly IFolderRepository _folderRepository;
    private readonly IFileSystemService _fileSystemService;

    public VaultService(
        INoteRepository noteRepository,
        IFolderRepository folderRepository,
        IFileSystemService fileSystemService)
    {
        _noteRepository = noteRepository;
        _folderRepository = folderRepository;
        _fileSystemService = fileSystemService;
    }

    public async Task<VaultStatsDto> GetVaultStatsAsync(CancellationToken ct = default)
    {
        var totalNotes = await _noteRepository.GetCountAsync(ct);
        var totalFolders = await _folderRepository.GetCountAsync(ct);
        var totalWords = await _noteRepository.GetTotalWordsAsync(ct);
        var notes = await _noteRepository.GetAllAsync(ct);
        var totalChars = notes.Sum(n => n.Stats.CharacterCount);
        var tags = await _noteRepository.GetAllTagsAsync(ct);
        var vaultPath = _fileSystemService.GetDefaultVaultDirectory();

        return new VaultStatsDto(
            totalNotes,
            totalFolders,
            totalWords,
            totalChars,
            tags.ToList(),
            DateTime.UtcNow,
            vaultPath
        );
    }

    public async Task<string> SyncVaultWithDiskAsync(string? customVaultPath = null, CancellationToken ct = default)
    {
        var vaultPath = customVaultPath ?? _fileSystemService.GetDefaultVaultDirectory();
        var folders = await _folderRepository.GetAllAsync(ct);
        var notes = await _noteRepository.GetAllAsync(ct);

        await _fileSystemService.SyncVaultWithDiskAsync(vaultPath, folders, notes, ct);
        return vaultPath;
    }

    public async Task<int> ImportNotesFromDirectoryAsync(string directoryPath, CancellationToken ct = default)
    {
        var importedNotes = await _fileSystemService.ImportNotesFromDirectoryAsync(directoryPath, ct);
        int count = 0;
        foreach (var note in importedNotes)
        {
            var exists = await _noteRepository.ExistsAsync(note.Id, ct);
            if (!exists)
            {
                await _noteRepository.AddAsync(note, ct);
                count++;
            }
        }
        return count;
    }

    public async Task<string> ExportNoteAsync(string noteId, string? targetDirectory = null, CancellationToken ct = default)
    {
        var note = await _noteRepository.GetByIdAsync(noteId, ct);
        if (note == null)
            throw new EntityNotFoundException("Note", noteId);

        return await _fileSystemService.ExportNoteToFileAsync(note, targetDirectory, ct);
    }

    public async Task<VaultGraphDto> GetVaultGraphAsync(CancellationToken ct = default)
    {
        var notes = await _noteRepository.GetAllAsync(ct);
        var nodes = new List<GraphNodeDto>();
        var links = new List<GraphLinkDto>();

        var noteMap = notes.ToDictionary(n => n.Id, n => n);
        var titleToIdMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        foreach (var note in notes)
        {
            if (!string.IsNullOrWhiteSpace(note.Title))
            {
                titleToIdMap[note.Title.Trim()] = note.Id;
            }

            nodes.Add(new GraphNodeDto(
                note.Id,
                note.Title,
                note.FolderId,
                note.Stats.WordCount,
                note.Tags.ToList()
            ));
        }

        var linkRegex = new System.Text.RegularExpressions.Regex(@"\[\[(.*?)\]\]");
        var existingLinkKeys = new HashSet<string>();
        var placeholderNodeIds = new HashSet<string>();

        foreach (var note in notes)
        {
            if (string.IsNullOrWhiteSpace(note.Content)) continue;

            var matches = linkRegex.Matches(note.Content);
            foreach (System.Text.RegularExpressions.Match match in matches)
            {
                var targetText = match.Groups[1].Value.Trim();
                if (string.IsNullOrEmpty(targetText)) continue;

                string? targetId = null;
                if (titleToIdMap.TryGetValue(targetText, out var idByTitle))
                {
                    targetId = idByTitle;
                }
                else if (noteMap.ContainsKey(targetText))
                {
                    targetId = targetText;
                }
                else
                {
                    // Create unresolved ghost node like Obsidian
                    targetId = $"unresolved_{targetText.ToLowerInvariant()}";
                    if (!placeholderNodeIds.Contains(targetId))
                    {
                        placeholderNodeIds.Add(targetId);
                        nodes.Add(new GraphNodeDto(targetId, targetText, null, 0, new List<string> { "unresolved" }));
                    }
                }

                if (targetId != null && targetId != note.Id)
                {
                    var linkKey = $"{note.Id}->{targetId}";
                    if (!existingLinkKeys.Contains(linkKey))
                    {
                        existingLinkKeys.Add(linkKey);
                        links.Add(new GraphLinkDto(note.Id, targetId, "wikilink"));
                    }
                }
            }
        }

        return new VaultGraphDto(nodes, links);
    }

    public async Task<byte[]> ExportVaultZipAsync(CancellationToken ct = default)
    {
        var vaultPath = _fileSystemService.GetDefaultVaultDirectory();
        var folders = await _folderRepository.GetAllAsync(ct);
        var notes = await _noteRepository.GetAllAsync(ct);
        await _fileSystemService.SyncVaultWithDiskAsync(vaultPath, folders, notes, ct);

        using var memoryStream = new MemoryStream();
        using (var archive = new System.IO.Compression.ZipArchive(memoryStream, System.IO.Compression.ZipArchiveMode.Create, true))
        {
            if (Directory.Exists(vaultPath))
            {
                var files = Directory.GetFiles(vaultPath, "*.*", SearchOption.AllDirectories);
                foreach (var file in files)
                {
                    var relativePath = Path.GetRelativePath(vaultPath, file).Replace('\\', '/');
                    var entry = archive.CreateEntry(relativePath, System.IO.Compression.CompressionLevel.Optimal);
                    using var entryStream = entry.Open();
                    using var fileStream = File.OpenRead(file);
                    fileStream.CopyTo(entryStream);
                }
            }
        }

        return memoryStream.ToArray();
    }

    public async Task<string> SaveAttachmentAsync(string fileName, byte[] bytes, CancellationToken ct = default)
    {
        var vaultPath = _fileSystemService.GetDefaultVaultDirectory();
        var attachmentsDir = Path.Combine(vaultPath, "attachments");
        if (!Directory.Exists(attachmentsDir))
        {
            Directory.CreateDirectory(attachmentsDir);
        }

        var ext = Path.GetExtension(fileName);
        if (string.IsNullOrEmpty(ext)) ext = ".png";
        var safeName = Path.GetFileNameWithoutExtension(fileName);
        if (string.IsNullOrWhiteSpace(safeName)) safeName = "image";
        var uniqueFileName = $"{DateTime.UtcNow:yyyyMMdd_HHmmss}_{Guid.NewGuid().ToString("N")[..6]}{ext}";
        var fullPath = Path.Combine(attachmentsDir, uniqueFileName);

        await File.WriteAllBytesAsync(fullPath, bytes, ct);
        return $"attachments/{uniqueFileName}";
    }
}
