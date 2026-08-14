using MeRkdown.Application.DTOs;
using MeRkdown.Application.Interfaces;
using MeRkdown.Domain.Exceptions;
using Microsoft.AspNetCore.Mvc;

namespace MeRkdown.Web.Controllers;

[ApiController]
[Route("api/[controller]")]
public class NotesController : ControllerBase
{
    private readonly INoteService _noteService;

    public NotesController(INoteService noteService)
    {
        _noteService = noteService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<NoteSummaryDto>>> GetNotes(
        [FromQuery] string? query,
        [FromQuery] string? tag,
        [FromQuery] string? folderId,
        [FromQuery] bool? onlyFavorites,
        CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(query) || !string.IsNullOrWhiteSpace(tag) || onlyFavorites == true)
        {
            var searchDto = new SearchQueryDto(query, tag, folderId, onlyFavorites);
            var results = await _noteService.SearchNotesAsync(searchDto, ct);
            return Ok(results);
        }

        if (folderId != null)
        {
            var folderNotes = await _noteService.GetNotesByFolderIdAsync(folderId, ct);
            return Ok(folderNotes);
        }

        var allNotes = await _noteService.GetAllNotesAsync(ct);
        return Ok(allNotes);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<NoteDto>> GetById(string id, CancellationToken ct)
    {
        var note = await _noteService.GetNoteByIdAsync(id, ct);
        if (note == null)
            return NotFound(new { message = $"Note '{id}' not found." });

        return Ok(note);
    }

    [HttpPost]
    public async Task<ActionResult<NoteDto>> Create([FromBody] CreateNoteDto dto, CancellationToken ct)
    {
        try
        {
            var created = await _noteService.CreateNoteAsync(dto, ct);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<NoteDto>> Update(string id, [FromBody] UpdateNoteDto dto, CancellationToken ct)
    {
        try
        {
            var updated = await _noteService.UpdateNoteAsync(id, dto, ct);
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
            await _noteService.DeleteNoteAsync(id, ct);
            return NoContent();
        }
        catch (EntityNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    [HttpPost("{id}/favorite")]
    public async Task<ActionResult<NoteDto>> ToggleFavorite(string id, CancellationToken ct)
    {
        try
        {
            var updated = await _noteService.ToggleFavoriteAsync(id, ct);
            return Ok(updated);
        }
        catch (EntityNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    [HttpPost("{id}/pin")]
    public async Task<ActionResult<NoteDto>> TogglePin(string id, CancellationToken ct)
    {
        try
        {
            var updated = await _noteService.TogglePinAsync(id, ct);
            return Ok(updated);
        }
        catch (EntityNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    [HttpPost("{id}/move")]
    public async Task<ActionResult<NoteDto>> Move(string id, [FromBody] MoveNoteRequest request, CancellationToken ct)
    {
        try
        {
            var updated = await _noteService.MoveNoteAsync(id, request.FolderId, ct);
            return Ok(updated);
        }
        catch (EntityNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    [HttpPost("render")]
    public ActionResult<MarkdownRenderResultDto> Render([FromBody] RenderMarkdownRequest request)
    {
        var result = _noteService.RenderMarkdown(request.Markdown ?? string.Empty);
        return Ok(result);
    }

    [HttpGet("tags")]
    public async Task<ActionResult<IReadOnlyList<string>>> GetTags(CancellationToken ct)
    {
        var tags = await _noteService.GetAllTagsAsync(ct);
        return Ok(tags);
    }

    [HttpGet("favorites")]
    public async Task<ActionResult<IReadOnlyList<NoteSummaryDto>>> GetFavorites(CancellationToken ct)
    {
        var favorites = await _noteService.GetFavoriteNotesAsync(ct);
        return Ok(favorites);
    }

    [HttpGet("pinned")]
    public async Task<ActionResult<IReadOnlyList<NoteSummaryDto>>> GetPinned(CancellationToken ct)
    {
        var pinned = await _noteService.GetPinnedNotesAsync(ct);
        return Ok(pinned);
    }

    [HttpPost("daily")]
    public async Task<ActionResult<NoteDto>> GetOrCreateDaily([FromBody] DailyNoteRequest? request, CancellationToken ct)
    {
        var note = await _noteService.GetOrCreateDailyNoteAsync(request?.Date, ct);
        return Ok(note);
    }

    [HttpGet("{id}/history")]
    public async Task<ActionResult<IReadOnlyList<NoteSnapshotDto>>> GetHistory(string id, CancellationToken ct)
    {
        var history = await _noteService.GetSnapshotsAsync(id, ct);
        return Ok(history);
    }

    [HttpPost("{id}/history/{snapshotId}/restore")]
    public async Task<ActionResult<NoteDto>> RestoreHistory(string id, string snapshotId, CancellationToken ct)
    {
        try
        {
            var note = await _noteService.RestoreSnapshotAsync(id, snapshotId, ct);
            return Ok(note);
        }
        catch (EntityNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }
}

public record MoveNoteRequest(string? FolderId);
public record RenderMarkdownRequest(string? Markdown);
public record DailyNoteRequest(DateTime? Date);
