using MeRkdown.Application.DTOs;
using MeRkdown.Application.Interfaces;
using MeRkdown.Domain.Exceptions;
using Microsoft.AspNetCore.Mvc;

namespace MeRkdown.Web.Controllers;

[ApiController]
[Route("api/[controller]")]
public class FoldersController : ControllerBase
{
    private readonly IFolderService _folderService;

    public FoldersController(IFolderService folderService)
    {
        _folderService = folderService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<FolderDto>>> GetAll(CancellationToken ct)
    {
        var folders = await _folderService.GetAllFoldersAsync(ct);
        return Ok(folders);
    }

    [HttpGet("tree")]
    public async Task<ActionResult<IReadOnlyList<FolderTreeDto>>> GetTree(CancellationToken ct)
    {
        var tree = await _folderService.GetFolderTreeAsync(ct);
        return Ok(tree);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<FolderDto>> GetById(string id, CancellationToken ct)
    {
        var folder = await _folderService.GetFolderByIdAsync(id, ct);
        if (folder == null)
            return NotFound(new { message = $"Folder '{id}' not found." });

        return Ok(folder);
    }

    [HttpPost]
    public async Task<ActionResult<FolderDto>> Create([FromBody] CreateFolderDto dto, CancellationToken ct)
    {
        try
        {
            var created = await _folderService.CreateFolderAsync(dto, ct);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<FolderDto>> Update(string id, [FromBody] UpdateFolderDto dto, CancellationToken ct)
    {
        try
        {
            var updated = await _folderService.UpdateFolderAsync(id, dto, ct);
            return Ok(updated);
        }
        catch (EntityNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id, CancellationToken ct)
    {
        try
        {
            await _folderService.DeleteFolderAsync(id, ct);
            return NoContent();
        }
        catch (EntityNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }
}
