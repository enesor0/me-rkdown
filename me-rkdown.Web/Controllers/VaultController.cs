using MeRkdown.Application.DTOs;
using MeRkdown.Application.Interfaces;
using MeRkdown.Domain.Exceptions;
using Microsoft.AspNetCore.Mvc;

namespace MeRkdown.Web.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VaultController : ControllerBase
{
    private readonly IVaultService _vaultService;

    public VaultController(IVaultService vaultService)
    {
        _vaultService = vaultService;
    }

    [HttpGet("stats")]
    public async Task<ActionResult<VaultStatsDto>> GetStats(CancellationToken ct)
    {
        var stats = await _vaultService.GetVaultStatsAsync(ct);
        return Ok(stats);
    }

    [HttpPost("sync")]
    public async Task<ActionResult<SyncVaultResponse>> Sync([FromBody] SyncVaultRequest? request, CancellationToken ct)
    {
        var path = await _vaultService.SyncVaultWithDiskAsync(request?.CustomVaultPath, ct);
        return Ok(new SyncVaultResponse(true, $"Vault successfully synced to disk at '{path}'", path));
    }

    [HttpPost("import")]
    public async Task<ActionResult<ImportNotesResponse>> Import([FromBody] ImportNotesRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.DirectoryPath))
            return BadRequest(new { message = "Directory path is required." });

        var count = await _vaultService.ImportNotesFromDirectoryAsync(request.DirectoryPath, ct);
        return Ok(new ImportNotesResponse(count, $"{count} notes imported successfully."));
    }

    [HttpPost("export/{noteId}")]
    public async Task<ActionResult<ExportNoteResponse>> Export(string noteId, [FromBody] ExportNoteRequest? request, CancellationToken ct)
    {
        try
        {
            var filePath = await _vaultService.ExportNoteAsync(noteId, request?.TargetDirectory, ct);
            return Ok(new ExportNoteResponse(filePath, $"Note successfully exported to '{filePath}'"));
        }
        catch (EntityNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    [HttpGet("graph")]
    public async Task<ActionResult<VaultGraphDto>> GetGraph(CancellationToken ct)
    {
        var graph = await _vaultService.GetVaultGraphAsync(ct);
        return Ok(graph);
    }

    [HttpGet("export-zip")]
    public async Task<IActionResult> ExportZip(CancellationToken ct)
    {
        var zipBytes = await _vaultService.ExportVaultZipAsync(ct);
        var fileName = $"me-rkdown_vault_{DateTime.UtcNow:yyyyMMdd_HHmmss}.zip";
        return File(zipBytes, "application/zip", fileName);
    }

    [HttpPost("attachments")]
    public async Task<ActionResult<AttachmentResponse>> UploadAttachment([FromBody] AttachmentUploadRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Base64Data))
            return BadRequest(new { message = "Base64 image data is required." });

        try
        {
            var rawBase64 = request.Base64Data;
            if (rawBase64.Contains(','))
            {
                rawBase64 = rawBase64.Substring(rawBase64.IndexOf(',') + 1);
            }
            var bytes = Convert.FromBase64String(rawBase64);
            var relativePath = await _vaultService.SaveAttachmentAsync(request.FileName ?? "pasted_image.png", bytes, ct);
            return Ok(new AttachmentResponse(true, relativePath, Path.GetFileName(relativePath)));
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Failed to save attachment: {ex.Message}" });
        }
    }
}

public record SyncVaultRequest(string? CustomVaultPath);
public record SyncVaultResponse(bool Success, string Message, string VaultPath);
public record ImportNotesRequest(string DirectoryPath);
public record ImportNotesResponse(int ImportedCount, string Message);
public record ExportNoteRequest(string? TargetDirectory);
public record ExportNoteResponse(string FilePath, string Message);
public record AttachmentUploadRequest(string Base64Data, string? FileName);
public record AttachmentResponse(bool Success, string Url, string FileName);
