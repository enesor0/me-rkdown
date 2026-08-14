using MeRkdown.Domain.Entities;

namespace MeRkdown.Domain.Interfaces.Services;

public interface IFileSystemService
{
    string GetDefaultVaultDirectory();
    Task<string> ExportNoteToFileAsync(Note note, string? targetDirectory = null, CancellationToken ct = default);
    Task<IReadOnlyList<Note>> ImportNotesFromDirectoryAsync(string directoryPath, CancellationToken ct = default);
    Task SyncVaultWithDiskAsync(string vaultDirectory, IReadOnlyList<Folder> folders, IReadOnlyList<Note> notes, CancellationToken ct = default);
    Task<string> ReadFileAsync(string filePath, CancellationToken ct = default);
    Task WriteFileAsync(string filePath, string content, CancellationToken ct = default);
    Task EnsureDirectoryExistsAsync(string directoryPath, CancellationToken ct = default);
}
