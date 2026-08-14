namespace MeRkdown.Domain.Entities;

public class Vault
{
    public string Name { get; private set; }
    public string RootPath { get; private set; }
    public DateTime LastSyncedAt { get; private set; }
    public int TotalNotes { get; private set; }
    public int TotalFolders { get; private set; }
    public int TotalWords { get; private set; }

    public Vault(string name, string rootPath, int totalNotes = 0, int totalFolders = 0, int totalWords = 0, DateTime? lastSyncedAt = null)
    {
        Name = name;
        RootPath = rootPath;
        TotalNotes = totalNotes;
        TotalFolders = totalFolders;
        TotalWords = totalWords;
        LastSyncedAt = lastSyncedAt ?? DateTime.UtcNow;
    }

    public void UpdateStats(int totalNotes, int totalFolders, int totalWords)
    {
        TotalNotes = totalNotes;
        TotalFolders = totalFolders;
        TotalWords = totalWords;
        LastSyncedAt = DateTime.UtcNow;
    }
}
