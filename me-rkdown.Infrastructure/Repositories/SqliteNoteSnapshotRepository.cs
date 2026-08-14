using Dapper;
using MeRkdown.Domain.Entities;
using MeRkdown.Domain.Interfaces.Repositories;
using MeRkdown.Infrastructure.Database;

namespace MeRkdown.Infrastructure.Repositories;

public class SqliteNoteSnapshotRepository : INoteSnapshotRepository
{
    private readonly ISqliteConnectionFactory _connectionFactory;

    public SqliteNoteSnapshotRepository(ISqliteConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    public async Task<NoteSnapshot?> GetByIdAsync(string id, CancellationToken ct = default)
    {
        using var connection = _connectionFactory.CreateConnection();
        const string sql = @"
            SELECT id AS Id, note_id AS NoteId, title AS Title, content AS Content,
                   created_at AS CreatedAt, word_count AS WordCount
            FROM note_snapshots
            WHERE id = @Id;";

        return await connection.QuerySingleOrDefaultAsync<NoteSnapshot>(
            new CommandDefinition(sql, new { Id = id }, cancellationToken: ct));
    }

    public async Task<IReadOnlyList<NoteSnapshot>> GetByNoteIdAsync(string noteId, int limit = 25, CancellationToken ct = default)
    {
        using var connection = _connectionFactory.CreateConnection();
        const string sql = @"
            SELECT id AS Id, note_id AS NoteId, title AS Title, content AS Content,
                   created_at AS CreatedAt, word_count AS WordCount
            FROM note_snapshots
            WHERE note_id = @NoteId
            ORDER BY created_at DESC
            LIMIT @Limit;";

        var result = await connection.QueryAsync<NoteSnapshot>(
            new CommandDefinition(sql, new { NoteId = noteId, Limit = limit }, cancellationToken: ct));

        return result.ToList();
    }

    public async Task AddAsync(NoteSnapshot snapshot, CancellationToken ct = default)
    {
        using var connection = _connectionFactory.CreateConnection();
        const string sql = @"
            INSERT INTO note_snapshots (id, note_id, title, content, created_at, word_count)
            VALUES (@Id, @NoteId, @Title, @Content, @CreatedAt, @WordCount);";

        await connection.ExecuteAsync(new CommandDefinition(sql, new
        {
            snapshot.Id,
            snapshot.NoteId,
            snapshot.Title,
            snapshot.Content,
            CreatedAt = snapshot.CreatedAt.ToString("o"),
            snapshot.WordCount
        }, cancellationToken: ct));
    }

    public async Task DeleteOlderThanAsync(string noteId, int keepCount = 20, CancellationToken ct = default)
    {
        using var connection = _connectionFactory.CreateConnection();
        const string sql = @"
            DELETE FROM note_snapshots
            WHERE note_id = @NoteId AND id NOT IN (
                SELECT id FROM note_snapshots
                WHERE note_id = @NoteId
                ORDER BY created_at DESC
                LIMIT @KeepCount
            );";

        await connection.ExecuteAsync(new CommandDefinition(sql, new { NoteId = noteId, KeepCount = keepCount }, cancellationToken: ct));
    }
}
