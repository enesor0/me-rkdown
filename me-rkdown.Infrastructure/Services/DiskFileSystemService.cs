using System.Text;
using System.Text.RegularExpressions;
using MeRkdown.Domain.Entities;
using MeRkdown.Domain.Interfaces.Services;
using Microsoft.Extensions.Configuration;

namespace MeRkdown.Infrastructure.Services;

public class DiskFileSystemService : IFileSystemService
{
    private readonly string _defaultVaultDirectory;

    public DiskFileSystemService(IConfiguration? configuration = null)
    {
        var configPath = configuration?["Vault:Path"];
        if (!string.IsNullOrWhiteSpace(configPath))
        {
            _defaultVaultDirectory = Path.GetFullPath(configPath);
        }
        else
        {
            _defaultVaultDirectory = Path.Combine(Directory.GetCurrentDirectory(), "vault");
        }

        if (!Directory.Exists(_defaultVaultDirectory))
        {
            Directory.CreateDirectory(_defaultVaultDirectory);
        }
    }

    public string GetDefaultVaultDirectory() => _defaultVaultDirectory;

    public async Task EnsureDirectoryExistsAsync(string directoryPath, CancellationToken ct = default)
    {
        if (!Directory.Exists(directoryPath))
        {
            Directory.CreateDirectory(directoryPath);
        }
        await Task.CompletedTask;
    }

    public async Task<string> ExportNoteToFileAsync(Note note, string? targetDirectory = null, CancellationToken ct = default)
    {
        var dir = targetDirectory ?? _defaultVaultDirectory;
        await EnsureDirectoryExistsAsync(dir, ct);

        var safeFileName = SanitizeFileName(note.Title) + ".md";
        var fullPath = Path.Combine(dir, safeFileName);

        var fileContent = FormatNoteAsMarkdownFile(note);
        await File.WriteAllTextAsync(fullPath, fileContent, Encoding.UTF8, ct);

        return fullPath;
    }

    public async Task<IReadOnlyList<Note>> ImportNotesFromDirectoryAsync(string directoryPath, CancellationToken ct = default)
    {
        if (!Directory.Exists(directoryPath))
            return Array.Empty<Note>();

        var mdFiles = Directory.GetFiles(directoryPath, "*.md", SearchOption.AllDirectories)
            .Concat(Directory.GetFiles(directoryPath, "*.markdown", SearchOption.AllDirectories))
            .ToList();

        var importedNotes = new List<Note>();

        foreach (var file in mdFiles)
        {
            try
            {
                var content = await File.ReadAllTextAsync(file, Encoding.UTF8, ct);
                var note = ParseMarkdownFile(file, content);
                importedNotes.Add(note);
            }
            catch
            {
                // Continue with other files if one fails
            }
        }

        return importedNotes;
    }

    public async Task SyncVaultWithDiskAsync(string vaultDirectory, IReadOnlyList<Folder> folders, IReadOnlyList<Note> notes, CancellationToken ct = default)
    {
        await EnsureDirectoryExistsAsync(vaultDirectory, ct);

        // Build folder path mapping
        var folderPathMap = new Dictionary<string, string>(); // folderId -> relative path
        var folderById = folders.ToDictionary(f => f.Id);

        string GetFolderPath(Folder f)
        {
            if (folderPathMap.TryGetValue(f.Id, out var existing))
                return existing;

            var safeName = SanitizeFileName(f.Name);
            if (!string.IsNullOrEmpty(f.ParentId) && folderById.TryGetValue(f.ParentId, out var parent))
            {
                var parentPath = GetFolderPath(parent);
                var full = Path.Combine(parentPath, safeName);
                folderPathMap[f.Id] = full;
                return full;
            }

            folderPathMap[f.Id] = safeName;
            return safeName;
        }

        foreach (var folder in folders)
        {
            var relPath = GetFolderPath(folder);
            var fullDir = Path.Combine(vaultDirectory, relPath);
            await EnsureDirectoryExistsAsync(fullDir, ct);
        }

        // Write notes to corresponding folder or root
        foreach (var note in notes)
        {
            var noteDir = vaultDirectory;
            if (!string.IsNullOrEmpty(note.FolderId) && folderById.TryGetValue(note.FolderId, out var f))
            {
                noteDir = Path.Combine(vaultDirectory, GetFolderPath(f));
            }

            await EnsureDirectoryExistsAsync(noteDir, ct);

            var safeFileName = SanitizeFileName(note.Title) + ".md";
            var notePath = Path.Combine(noteDir, safeFileName);
            var noteFileContent = FormatNoteAsMarkdownFile(note);

            await File.WriteAllTextAsync(notePath, noteFileContent, Encoding.UTF8, ct);
        }
    }

    public async Task<string> ReadFileAsync(string filePath, CancellationToken ct = default)
    {
        return await File.ReadAllTextAsync(filePath, Encoding.UTF8, ct);
    }

    public async Task WriteFileAsync(string filePath, string content, CancellationToken ct = default)
    {
        var dir = Path.GetDirectoryName(filePath);
        if (!string.IsNullOrEmpty(dir))
        {
            await EnsureDirectoryExistsAsync(dir, ct);
        }
        await File.WriteAllTextAsync(filePath, content, Encoding.UTF8, ct);
    }

    private static string FormatNoteAsMarkdownFile(Note note)
    {
        var sb = new StringBuilder();
        sb.AppendLine("---");
        sb.AppendLine($"id: {note.Id}");
        sb.AppendLine($"title: \"{note.Title.Replace("\"", "\\\"")}\"");
        if (note.Tags.Count > 0)
        {
            sb.AppendLine($"tags: [{string.Join(", ", note.Tags.Select(t => $"\"{t}\""))}]");
        }
        sb.AppendLine($"is_favorite: {note.IsFavorite.ToString().ToLowerInvariant()}");
        sb.AppendLine($"is_pinned: {note.IsPinned.ToString().ToLowerInvariant()}");
        sb.AppendLine($"created_at: {note.CreatedAt:o}");
        sb.AppendLine($"updated_at: {note.UpdatedAt:o}");
        sb.AppendLine("---");
        sb.AppendLine();
        sb.Append(note.Content);

        return sb.ToString();
    }

    private static Note ParseMarkdownFile(string filePath, string rawContent)
    {
        var fileName = Path.GetFileNameWithoutExtension(filePath);
        var title = fileName;
        var content = rawContent;
        var tags = new List<string>();
        var isFavorite = false;
        var isPinned = false;
        DateTime? createdAt = null;
        DateTime? updatedAt = null;
        string? id = null;

        // Check for YAML frontmatter --- ... ---
        var frontmatterRegex = new Regex(@"^---\r?\n([\s\S]*?)\r?\n---\r?\n", RegexOptions.Compiled);
        var match = frontmatterRegex.Match(rawContent);

        if (match.Success)
        {
            var yaml = match.Groups[1].Value;
            content = rawContent.Substring(match.Length);

            var lines = yaml.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
            foreach (var line in lines)
            {
                var separatorIndex = line.IndexOf(':');
                if (separatorIndex <= 0) continue;

                var key = line[..separatorIndex].Trim().ToLowerInvariant();
                var value = line[(separatorIndex + 1)..].Trim().Trim('"', '\'');

                switch (key)
                {
                    case "id":
                        id = value;
                        break;
                    case "title":
                        if (!string.IsNullOrWhiteSpace(value)) title = value;
                        break;
                    case "tags":
                        var tagMatches = Regex.Matches(value, @"[a-zA-Z0-9_\-\/]+");
                        tags.AddRange(tagMatches.Select(m => m.Value.ToLowerInvariant()));
                        break;
                    case "is_favorite":
                        bool.TryParse(value, out isFavorite);
                        break;
                    case "is_pinned":
                        bool.TryParse(value, out isPinned);
                        break;
                    case "created_at":
                        if (DateTime.TryParse(value, out var dtc)) createdAt = dtc;
                        break;
                    case "updated_at":
                        if (DateTime.TryParse(value, out var dtu)) updatedAt = dtu;
                        break;
                }
            }
        }
        else
        {
            // If no frontmatter, try to find first H1 heading for title
            var h1Match = Regex.Match(rawContent, @"^#\s+(.+)$", RegexOptions.Multiline);
            if (h1Match.Success)
            {
                title = h1Match.Groups[1].Value.Trim();
            }
        }

        return new Note(
            title: title,
            content: content,
            folderId: null,
            tags: tags,
            id: id,
            createdAt: createdAt,
            updatedAt: updatedAt,
            isFavorite: isFavorite,
            isPinned: isPinned
        );
    }

    private static string SanitizeFileName(string name)
    {
        var invalidChars = Path.GetInvalidFileNameChars();
        var clean = new string(name.Select(ch => invalidChars.Contains(ch) ? '_' : ch).ToArray()).Trim();
        return string.IsNullOrWhiteSpace(clean) ? "Untitled" : clean;
    }
}
