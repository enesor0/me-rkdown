using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;

namespace MeRkdown.Infrastructure.Database;

public interface ISqliteConnectionFactory
{
    SqliteConnection CreateConnection();
    string ConnectionString { get; }
    string DatabasePath { get; }
}

public class SqliteConnectionFactory : ISqliteConnectionFactory
{
    public string DatabasePath { get; }
    public string ConnectionString { get; }

    public SqliteConnectionFactory(IConfiguration? configuration = null)
    {
        var dbPath = configuration?["Database:Path"] ?? Path.Combine(AppContext.BaseDirectory, "data", "merkdown.db");
        var dir = Path.GetDirectoryName(dbPath);
        if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
        {
            Directory.CreateDirectory(dir);
        }

        DatabasePath = dbPath;
        ConnectionString = $"Data Source={DatabasePath};Mode=ReadWriteCreate;Cache=Shared";
    }

    public SqliteConnection CreateConnection()
    {
        var connection = new SqliteConnection(ConnectionString);
        connection.Open();

        using var command = connection.CreateCommand();
        command.CommandText = @"
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA foreign_keys = ON;
            PRAGMA temp_store = MEMORY;
        ";
        command.ExecuteNonQuery();

        return connection;
    }
}
