using MeRkdown.Application.DTOs;
using MeRkdown.Application.Interfaces;
using MeRkdown.Application.Mappers;
using MeRkdown.Domain.Entities;
using MeRkdown.Domain.Exceptions;
using MeRkdown.Domain.Interfaces.Repositories;
using MeRkdown.Domain.Interfaces.Services;

namespace MeRkdown.Application.Services;

public class NoteService : INoteService
{
    private readonly INoteRepository _noteRepository;
    private readonly IFolderRepository _folderRepository;
    private readonly INoteSnapshotRepository _snapshotRepository;
    private readonly IMarkdownProcessorService _markdownProcessor;

    public NoteService(
        INoteRepository noteRepository,
        IFolderRepository folderRepository,
        INoteSnapshotRepository snapshotRepository,
        IMarkdownProcessorService markdownProcessor)
    {
        _noteRepository = noteRepository;
        _folderRepository = folderRepository;
        _snapshotRepository = snapshotRepository;
        _markdownProcessor = markdownProcessor;
    }

    public async Task<NoteDto> CreateNoteAsync(CreateNoteDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
        {
            throw new ValidationException("Note title cannot be empty.");
        }

        if (!string.IsNullOrEmpty(dto.FolderId))
        {
            var folderExists = await _folderRepository.ExistsAsync(dto.FolderId, ct);
            if (!folderExists)
                throw new EntityNotFoundException("Folder", dto.FolderId);
        }

        var tags = dto.Tags ?? new List<string>();
        if (!string.IsNullOrWhiteSpace(dto.Content))
        {
            var autoTags = _markdownProcessor.ExtractTags(dto.Content);
            foreach (var t in autoTags)
            {
                if (!tags.Contains(t, StringComparer.OrdinalIgnoreCase))
                    tags.Add(t);
            }
        }

        var note = Note.Create(dto.Title, dto.Content, dto.FolderId, tags);
        await _noteRepository.AddAsync(note, ct);

        return note.ToDto();
    }

    public async Task<NoteDto?> GetNoteByIdAsync(string id, CancellationToken ct = default)
    {
        var note = await _noteRepository.GetByIdAsync(id, ct);
        return note?.ToDto();
    }

    public async Task<IReadOnlyList<NoteSummaryDto>> GetAllNotesAsync(CancellationToken ct = default)
    {
        var notes = await _noteRepository.GetAllAsync(ct);
        return notes.Select(n => n.ToSummaryDto()).ToList();
    }

    public async Task<IReadOnlyList<NoteSummaryDto>> GetNotesByFolderIdAsync(string? folderId, CancellationToken ct = default)
    {
        var notes = await _noteRepository.GetByFolderIdAsync(folderId, ct);
        return notes.Select(n => n.ToSummaryDto()).ToList();
    }

    public async Task<IReadOnlyList<NoteSummaryDto>> GetFavoriteNotesAsync(CancellationToken ct = default)
    {
        var notes = await _noteRepository.GetFavoritesAsync(ct);
        return notes.Select(n => n.ToSummaryDto()).ToList();
    }

    public async Task<IReadOnlyList<NoteSummaryDto>> GetPinnedNotesAsync(CancellationToken ct = default)
    {
        var notes = await _noteRepository.GetPinnedAsync(ct);
        return notes.Select(n => n.ToSummaryDto()).ToList();
    }

    public async Task<IReadOnlyList<NoteSummaryDto>> SearchNotesAsync(SearchQueryDto query, CancellationToken ct = default)
    {
        var notes = await _noteRepository.SearchAsync(query.Query ?? string.Empty, query.Tag, query.FolderId, ct);
        if (query.OnlyFavorites == true)
        {
            notes = notes.Where(n => n.IsFavorite).ToList();
        }
        return notes.Select(n => n.ToSummaryDto()).ToList();
    }

    public async Task<IReadOnlyList<string>> GetAllTagsAsync(CancellationToken ct = default)
    {
        return await _noteRepository.GetAllTagsAsync(ct);
    }

    public async Task<NoteDto> UpdateNoteAsync(string id, UpdateNoteDto dto, CancellationToken ct = default)
    {
        var note = await _noteRepository.GetByIdAsync(id, ct);
        if (note == null)
            throw new EntityNotFoundException("Note", id);

        var oldContent = note.Content;
        if (!string.IsNullOrWhiteSpace(dto.Title))
        {
            note.Rename(dto.Title);
        }

        note.UpdateContent(dto.Content);

        if (dto.FolderId != null)
        {
            if (dto.FolderId != note.FolderId)
            {
                if (!string.IsNullOrEmpty(dto.FolderId))
                {
                    var folderExists = await _folderRepository.ExistsAsync(dto.FolderId, ct);
                    if (!folderExists)
                        throw new EntityNotFoundException("Folder", dto.FolderId);
                }
                note.MoveToFolder(dto.FolderId);
            }
        }

        var tags = dto.Tags ?? new List<string>();
        var autoTags = _markdownProcessor.ExtractTags(dto.Content);
        foreach (var t in autoTags)
        {
            if (!tags.Contains(t, StringComparer.OrdinalIgnoreCase))
                tags.Add(t);
        }
        note.SetTags(tags);

        if (dto.IsFavorite.HasValue)
            note.SetFavorite(dto.IsFavorite.Value);

        if (dto.IsPinned.HasValue)
            note.SetPinned(dto.IsPinned.Value);

        await _noteRepository.UpdateAsync(note, ct);

        // Save snapshot if content changed
        if (oldContent != dto.Content)
        {
            try
            {
                var snapshot = new NoteSnapshot(note.Id, note.Title, note.Content, note.Stats.WordCount);
                await _snapshotRepository.AddAsync(snapshot, ct);
                await _snapshotRepository.DeleteOlderThanAsync(note.Id, 25, ct);
            }
            catch
            {
                // Silently continue if snapshot save fails
            }
        }

        return note.ToDto();
    }

    public async Task DeleteNoteAsync(string id, CancellationToken ct = default)
    {
        var exists = await _noteRepository.ExistsAsync(id, ct);
        if (!exists)
            throw new EntityNotFoundException("Note", id);

        await _noteRepository.DeleteAsync(id, ct);
    }

    public async Task<NoteDto> ToggleFavoriteAsync(string id, CancellationToken ct = default)
    {
        var note = await _noteRepository.GetByIdAsync(id, ct);
        if (note == null)
            throw new EntityNotFoundException("Note", id);

        note.ToggleFavorite();
        await _noteRepository.UpdateAsync(note, ct);

        return note.ToDto();
    }

    public async Task<NoteDto> TogglePinAsync(string id, CancellationToken ct = default)
    {
        var note = await _noteRepository.GetByIdAsync(id, ct);
        if (note == null)
            throw new EntityNotFoundException("Note", id);

        note.TogglePin();
        await _noteRepository.UpdateAsync(note, ct);

        return note.ToDto();
    }

    public async Task<NoteDto> MoveNoteAsync(string id, string? newFolderId, CancellationToken ct = default)
    {
        var note = await _noteRepository.GetByIdAsync(id, ct);
        if (note == null)
            throw new EntityNotFoundException("Note", id);

        if (!string.IsNullOrEmpty(newFolderId))
        {
            var folderExists = await _folderRepository.ExistsAsync(newFolderId, ct);
            if (!folderExists)
                throw new EntityNotFoundException("Folder", newFolderId);
        }

        note.MoveToFolder(newFolderId);
        await _noteRepository.UpdateAsync(note, ct);

        return note.ToDto();
    }

    public MarkdownRenderResultDto RenderMarkdown(string markdown)
    {
        var html = _markdownProcessor.RenderToHtml(markdown);
        var toc = _markdownProcessor.ExtractTableOfContents(markdown);
        var tags = _markdownProcessor.ExtractTags(markdown);
        var wikilinks = _markdownProcessor.ExtractWikilinks(markdown);
        var stats = _markdownProcessor.CalculateStats(markdown);

        return new MarkdownRenderResultDto(html, toc, tags, wikilinks, stats);
    }

    public async Task<NoteDto> GetOrCreateDailyNoteAsync(DateTime? date = null, CancellationToken ct = default)
    {
        var targetDate = date ?? DateTime.Now;
        var dateStr = targetDate.ToString("yyyy-MM-dd");
        var title = $"{dateStr}";

        // Find or create "Daily" folder
        var folders = await _folderRepository.GetAllAsync(ct);
        var dailyFolder = folders.FirstOrDefault(f => f.Name.Equals("Daily", StringComparison.OrdinalIgnoreCase) || f.Name.Equals("Günlük", StringComparison.OrdinalIgnoreCase));
        
        string folderId;
        if (dailyFolder == null)
        {
            var newFolder = Folder.Create("Daily", null, "#10b981", "calendar");
            await _folderRepository.AddAsync(newFolder, ct);
            folderId = newFolder.Id;
        }
        else
        {
            folderId = dailyFolder.Id;
        }

        // Search for existing daily note
        var existingNotes = await _noteRepository.GetByFolderIdAsync(folderId, ct);
        var existing = existingNotes.FirstOrDefault(n => n.Title.Equals(title, StringComparison.OrdinalIgnoreCase));

        if (existing != null)
        {
            return (await _noteRepository.GetByIdAsync(existing.Id, ct))!.ToDto();
        }

        var defaultContent = $"# 📅 {dateStr} Günlük Notu\n\n## 🎯 Günün Hedefleri\n- [ ] \n\n## 📝 Notlar & Düşünceler\n\n";
        var newNote = Note.Create(title, defaultContent, folderId, new[] { "gunluk", "daily" });
        await _noteRepository.AddAsync(newNote, ct);

        return newNote.ToDto();
    }

    public async Task<IReadOnlyList<NoteSnapshotDto>> GetSnapshotsAsync(string noteId, CancellationToken ct = default)
    {
        var snapshots = await _snapshotRepository.GetByNoteIdAsync(noteId, 25, ct);
        return snapshots.Select(s => new NoteSnapshotDto(
            s.Id,
            s.NoteId,
            s.Title,
            s.Content,
            s.CreatedAt,
            s.WordCount
        )).ToList();
    }

    public async Task<NoteDto> RestoreSnapshotAsync(string noteId, string snapshotId, CancellationToken ct = default)
    {
        var snapshot = await _snapshotRepository.GetByIdAsync(snapshotId, ct);
        if (snapshot == null || snapshot.NoteId != noteId)
            throw new EntityNotFoundException("NoteSnapshot", snapshotId);

        var note = await _noteRepository.GetByIdAsync(noteId, ct);
        if (note == null)
            throw new EntityNotFoundException("Note", noteId);

        note.Rename(snapshot.Title);
        note.UpdateContent(snapshot.Content);
        await _noteRepository.UpdateAsync(note, ct);

        return note.ToDto();
    }
}
