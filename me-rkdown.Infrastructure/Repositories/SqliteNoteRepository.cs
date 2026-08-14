using Dapper;
using MeRkdown.Domain.Entities;
using MeRkdown.Domain.Interfaces.Repositories;
using MeRkdown.Infrastructure.Database;

namespace MeRkdown.Infrastructure.Repositories;

public class SqliteNoteRepository : INoteRepository
{
    private readonly ISqliteConnectionFactory _connectionFactory;

    public SqliteNoteRepository(ISqliteConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    private class NoteDbModel
    {
        public string id { get; set; } = string.Empty;
        public string title { get; set; } = string.Empty;
        public string content { get; set; } = string.Empty;
        public string? folder_id { get; set; }
        public string tags { get; set; } = string.Empty;
        public int is_favorite { get; set; }
        public int is_pinned { get; set; }
        public string created_at { get; set; } = string.Empty;
        public string updated_at { get; set; } = string.Empty;
        public int word_count { get; set; }
        public int character_count { get; set; }
        public int reading_time_minutes { get; set; }
        public int line_count { get; set; }

        public Note ToEntity()
        {
            var tagList = string.IsNullOrWhiteSpace(tags)
                ? new List<string>()
                : tags.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(t => t.Trim()).ToList();

            var createdAt = DateTime.TryParse(created_at, out var dtCreated) ? dtCreated : DateTime.UtcNow;
            var updatedAt = DateTime.TryParse(updated_at, out var dtUpdated) ? dtUpdated : DateTime.UtcNow;

            return new Note(
                title: title,
                content: content,
                folderId: folder_id,
                tags: tagList,
                id: id,
                createdAt: createdAt,
                updatedAt: updatedAt,
                isFavorite: is_favorite == 1,
                isPinned: is_pinned == 1
            );
        }
    }

    public async Task<Note?> GetByIdAsync(string id, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var model = await conn.QuerySingleOrDefaultAsync<NoteDbModel>(
            "SELECT * FROM notes WHERE id = @Id;", new { Id = id });

        return model?.ToEntity();
    }

    public async Task<IReadOnlyList<Note>> GetAllAsync(CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var models = await conn.QueryAsync<NoteDbModel>(
            "SELECT * FROM notes ORDER BY is_pinned DESC, updated_at DESC;");

        return models.Select(m => m.ToEntity()).ToList();
    }

    public async Task<IReadOnlyList<Note>> GetByFolderIdAsync(string? folderId, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        IEnumerable<NoteDbModel> models;

        if (string.IsNullOrEmpty(folderId))
        {
            models = await conn.QueryAsync<NoteDbModel>(
                "SELECT * FROM notes WHERE folder_id IS NULL OR folder_id = '' ORDER BY is_pinned DESC, updated_at DESC;");
        }
        else
        {
            models = await conn.QueryAsync<NoteDbModel>(
                "SELECT * FROM notes WHERE folder_id = @FolderId ORDER BY is_pinned DESC, updated_at DESC;",
                new { FolderId = folderId });
        }

        return models.Select(m => m.ToEntity()).ToList();
    }

    public async Task<IReadOnlyList<Note>> GetFavoritesAsync(CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var models = await conn.QueryAsync<NoteDbModel>(
            "SELECT * FROM notes WHERE is_favorite = 1 ORDER BY is_pinned DESC, updated_at DESC;");

        return models.Select(m => m.ToEntity()).ToList();
    }

    public async Task<IReadOnlyList<Note>> GetPinnedAsync(CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var models = await conn.QueryAsync<NoteDbModel>(
            "SELECT * FROM notes WHERE is_pinned = 1 ORDER BY updated_at DESC;");

        return models.Select(m => m.ToEntity()).ToList();
    }

    public async Task<IReadOnlyList<Note>> SearchAsync(string query, string? tag = null, string? folderId = null, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var sql = "SELECT * FROM notes WHERE 1=1";
        var parameters = new DynamicParameters();

        if (!string.IsNullOrWhiteSpace(query))
        {
            sql += " AND (title LIKE @QueryPattern OR content LIKE @QueryPattern)";
            parameters.Add("QueryPattern", $"%{query.Trim()}%");
        }

        if (!string.IsNullOrWhiteSpace(tag))
        {
            sql += " AND tags LIKE @TagPattern";
            parameters.Add("TagPattern", $"%{tag.Trim().ToLowerInvariant().TrimStart('#')}%");
        }

        if (!string.IsNullOrEmpty(folderId))
        {
            sql += " AND folder_id = @FolderId";
            parameters.Add("FolderId", folderId);
        }

        sql += " ORDER BY is_pinned DESC, updated_at DESC LIMIT 100;";

        var models = await conn.QueryAsync<NoteDbModel>(sql, parameters);
        return models.Select(m => m.ToEntity()).ToList();
    }

    public async Task<IReadOnlyList<string>> GetAllTagsAsync(CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var tagStrings = await conn.QueryAsync<string>("SELECT tags FROM notes WHERE tags != '';");

        return tagStrings
            .SelectMany(t => t.Split(',', StringSplitOptions.RemoveEmptyEntries))
            .Select(t => t.Trim().ToLowerInvariant().TrimStart('#'))
            .Where(t => !string.IsNullOrEmpty(t))
            .Distinct()
            .OrderBy(t => t)
            .ToList();
    }

    public async Task<int> GetCountAsync(CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        return await conn.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM notes;");
    }

    public async Task<int> GetTotalWordsAsync(CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        return await conn.ExecuteScalarAsync<int>("SELECT COALESCE(SUM(word_count), 0) FROM notes;");
    }

    public async Task AddAsync(Note note, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var tagsStr = string.Join(",", note.Tags);

        var sql = @"
            INSERT INTO notes (
                id, title, content, folder_id, tags, is_favorite, is_pinned, 
                created_at, updated_at, word_count, character_count, reading_time_minutes, line_count
            ) VALUES (
                @Id, @Title, @Content, @FolderId, @Tags, @IsFavorite, @IsPinned,
                @CreatedAt, @UpdatedAt, @WordCount, @CharacterCount, @ReadingTimeMinutes, @LineCount
            );";

        await conn.ExecuteAsync(sql, new
        {
            Id = note.Id,
            Title = note.Title,
            Content = note.Content,
            FolderId = note.FolderId,
            Tags = tagsStr,
            IsFavorite = note.IsFavorite ? 1 : 0,
            IsPinned = note.IsPinned ? 1 : 0,
            CreatedAt = note.CreatedAt.ToString("o"),
            UpdatedAt = note.UpdatedAt.ToString("o"),
            WordCount = note.Stats.WordCount,
            CharacterCount = note.Stats.CharacterCount,
            ReadingTimeMinutes = note.Stats.ReadingTimeMinutes,
            LineCount = note.Stats.LineCount
        });
    }

    public async Task UpdateAsync(Note note, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var tagsStr = string.Join(",", note.Tags);

        var sql = @"
            UPDATE notes SET
                title = @Title,
                content = @Content,
                folder_id = @FolderId,
                tags = @Tags,
                is_favorite = @IsFavorite,
                is_pinned = @IsPinned,
                updated_at = @UpdatedAt,
                word_count = @WordCount,
                character_count = @CharacterCount,
                reading_time_minutes = @ReadingTimeMinutes,
                line_count = @LineCount
            WHERE id = @Id;";

        await conn.ExecuteAsync(sql, new
        {
            Id = note.Id,
            Title = note.Title,
            Content = note.Content,
            FolderId = note.FolderId,
            Tags = tagsStr,
            IsFavorite = note.IsFavorite ? 1 : 0,
            IsPinned = note.IsPinned ? 1 : 0,
            UpdatedAt = note.UpdatedAt.ToString("o"),
            WordCount = note.Stats.WordCount,
            CharacterCount = note.Stats.CharacterCount,
            ReadingTimeMinutes = note.Stats.ReadingTimeMinutes,
            LineCount = note.Stats.LineCount
        });
    }

    public async Task DeleteAsync(string id, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        await conn.ExecuteAsync("DELETE FROM notes WHERE id = @Id;", new { Id = id });
    }

    public async Task<bool> ExistsAsync(string id, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var count = await conn.ExecuteScalarAsync<int>("SELECT COUNT(1) FROM notes WHERE id = @Id;", new { Id = id });
        return count > 0;
    }
}
