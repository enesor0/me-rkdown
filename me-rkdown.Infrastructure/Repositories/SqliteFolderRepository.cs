using Dapper;
using MeRkdown.Domain.Entities;
using MeRkdown.Domain.Interfaces.Repositories;
using MeRkdown.Infrastructure.Database;

namespace MeRkdown.Infrastructure.Repositories;

public class SqliteFolderRepository : IFolderRepository
{
    private readonly ISqliteConnectionFactory _connectionFactory;

    public SqliteFolderRepository(ISqliteConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    private class FolderDbModel
    {
        public string id { get; set; } = string.Empty;
        public string name { get; set; } = string.Empty;
        public string? parent_id { get; set; }
        public string? color { get; set; }
        public string? icon { get; set; }
        public string created_at { get; set; } = string.Empty;
        public string updated_at { get; set; } = string.Empty;

        public Folder ToEntity()
        {
            var createdAt = DateTime.TryParse(created_at, out var dtCreated) ? dtCreated : DateTime.UtcNow;
            var updatedAt = DateTime.TryParse(updated_at, out var dtUpdated) ? dtUpdated : DateTime.UtcNow;

            return new Folder(
                name: name,
                parentId: parent_id,
                color: color,
                icon: icon,
                id: id,
                createdAt: createdAt,
                updatedAt: updatedAt
            );
        }
    }

    public async Task<Folder?> GetByIdAsync(string id, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var model = await conn.QuerySingleOrDefaultAsync<FolderDbModel>(
            "SELECT * FROM folders WHERE id = @Id;", new { Id = id });

        return model?.ToEntity();
    }

    public async Task<IReadOnlyList<Folder>> GetAllAsync(CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var models = await conn.QueryAsync<FolderDbModel>(
            "SELECT * FROM folders ORDER BY name ASC;");

        return models.Select(m => m.ToEntity()).ToList();
    }

    public async Task<IReadOnlyList<Folder>> GetSubFoldersAsync(string? parentId, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        IEnumerable<FolderDbModel> models;

        if (string.IsNullOrEmpty(parentId))
        {
            models = await conn.QueryAsync<FolderDbModel>(
                "SELECT * FROM folders WHERE parent_id IS NULL OR parent_id = '' ORDER BY name ASC;");
        }
        else
        {
            models = await conn.QueryAsync<FolderDbModel>(
                "SELECT * FROM folders WHERE parent_id = @ParentId ORDER BY name ASC;",
                new { ParentId = parentId });
        }

        return models.Select(m => m.ToEntity()).ToList();
    }

    public async Task<int> GetCountAsync(CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        return await conn.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM folders;");
    }

    public async Task AddAsync(Folder folder, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var sql = @"
            INSERT INTO folders (id, name, parent_id, color, icon, created_at, updated_at)
            VALUES (@Id, @Name, @ParentId, @Color, @Icon, @CreatedAt, @UpdatedAt);";

        await conn.ExecuteAsync(sql, new
        {
            Id = folder.Id,
            Name = folder.Name,
            ParentId = folder.ParentId,
            Color = folder.Color,
            Icon = folder.Icon,
            CreatedAt = folder.CreatedAt.ToString("o"),
            UpdatedAt = folder.UpdatedAt.ToString("o")
        });
    }

    public async Task UpdateAsync(Folder folder, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var sql = @"
            UPDATE folders SET
                name = @Name,
                parent_id = @ParentId,
                color = @Color,
                icon = @Icon,
                updated_at = @UpdatedAt
            WHERE id = @Id;";

        await conn.ExecuteAsync(sql, new
        {
            Id = folder.Id,
            Name = folder.Name,
            ParentId = folder.ParentId,
            Color = folder.Color,
            Icon = folder.Icon,
            UpdatedAt = folder.UpdatedAt.ToString("o")
        });
    }

    public async Task DeleteAsync(string id, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        // Set any child folder parent_id to NULL
        await conn.ExecuteAsync("UPDATE folders SET parent_id = NULL WHERE parent_id = @Id;", new { Id = id });
        // Set any notes folder_id to NULL
        await conn.ExecuteAsync("UPDATE notes SET folder_id = NULL WHERE folder_id = @Id;", new { Id = id });
        // Delete folder
        await conn.ExecuteAsync("DELETE FROM folders WHERE id = @Id;", new { Id = id });
    }

    public async Task<bool> ExistsAsync(string id, CancellationToken ct = default)
    {
        using var conn = _connectionFactory.CreateConnection();
        var count = await conn.ExecuteScalarAsync<int>("SELECT COUNT(1) FROM folders WHERE id = @Id;", new { Id = id });
        return count > 0;
    }
}
