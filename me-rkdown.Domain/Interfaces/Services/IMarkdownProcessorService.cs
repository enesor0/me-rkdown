using MeRkdown.Domain.Models;
using MeRkdown.Domain.ValueObjects;

namespace MeRkdown.Domain.Interfaces.Services;

public interface IMarkdownProcessorService
{
    string RenderToHtml(string markdown);
    IReadOnlyList<TableOfContentItem> ExtractTableOfContents(string markdown);
    IReadOnlyList<string> ExtractTags(string markdown);
    IReadOnlyList<string> ExtractWikilinks(string markdown);
    NoteStats CalculateStats(string markdown);
}
