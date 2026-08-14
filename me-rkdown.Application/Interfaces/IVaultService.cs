using MeRkdown.Application.DTOs;

namespace MeRkdown.Application.Interfaces;

public interface IVaultService
{
    Task<VaultStatsDto> GetVaultStatsAsync(CancellationToken ct = default);
    Task<string> SyncVaultWithDiskAsync(string? customVaultPath = null, CancellationToken ct = default);
    Task<int> ImportNotesFromDirectoryAsync(string directoryPath, CancellationToken ct = default);
    Task<string> ExportNoteAsync(string noteId, string? targetDirectory = null, CancellationToken ct = default);
    Task<VaultGraphDto> GetVaultGraphAsync(CancellationToken ct = default);
    Task<byte[]> ExportVaultZipAsync(CancellationToken ct = default);
    Task<string> SaveAttachmentAsync(string fileName, byte[] bytes, CancellationToken ct = default);
}
