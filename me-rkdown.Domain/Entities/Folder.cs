using MeRkdown.Domain.Exceptions;

namespace MeRkdown.Domain.Entities;

public class Folder
{
    public string Id { get; private set; }
    public string Name { get; private set; }
    public string? ParentId { get; private set; }
    public string? Color { get; private set; }
    public string? Icon { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }

    // Navigation / Hierarchy collections
    public List<Folder> SubFolders { get; private set; } = new();
    public List<Note> Notes { get; private set; } = new();

    private Folder()
    {
        Id = Guid.NewGuid().ToString("N");
        Name = "New Folder";
        CreatedAt = DateTime.UtcNow;
        UpdatedAt = DateTime.UtcNow;
    }

    public Folder(
        string name,
        string? parentId = null,
        string? color = null,
        string? icon = null,
        string? id = null,
        DateTime? createdAt = null,
        DateTime? updatedAt = null)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ValidationException("Folder name cannot be empty.");

        Id = id ?? Guid.NewGuid().ToString("N");
        Name = name.Trim();
        ParentId = parentId;
        Color = color;
        Icon = icon;
        CreatedAt = createdAt ?? DateTime.UtcNow;
        UpdatedAt = updatedAt ?? DateTime.UtcNow;
    }

    public void Rename(string newName)
    {
        if (string.IsNullOrWhiteSpace(newName))
            throw new ValidationException("Folder name cannot be empty.");

        Name = newName.Trim();
        UpdatedAt = DateTime.UtcNow;
    }

    public void MoveToParent(string? newParentId)
    {
        if (newParentId == Id)
            throw new ValidationException("Folder cannot be its own parent.");

        ParentId = newParentId;
        UpdatedAt = DateTime.UtcNow;
    }

    public void SetColor(string? color)
    {
        Color = color;
        UpdatedAt = DateTime.UtcNow;
    }

    public void SetIcon(string? icon)
    {
        Icon = icon;
        UpdatedAt = DateTime.UtcNow;
    }

    public static Folder Create(string name, string? parentId = null, string? color = null, string? icon = null)
    {
        return new Folder(name, parentId, color, icon);
    }
}
