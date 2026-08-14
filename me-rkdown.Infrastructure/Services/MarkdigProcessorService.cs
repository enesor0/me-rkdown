using System.Text;
using System.Text.RegularExpressions;
using Markdig;
using Markdig.Syntax;
using Markdig.Syntax.Inlines;
using MeRkdown.Domain.Interfaces.Services;
using MeRkdown.Domain.Models;
using MeRkdown.Domain.ValueObjects;

namespace MeRkdown.Infrastructure.Services;

public class MarkdigProcessorService : IMarkdownProcessorService
{
    private readonly MarkdownPipeline _pipeline;

    public MarkdigProcessorService()
    {
        _pipeline = new MarkdownPipelineBuilder()
            .UseAdvancedExtensions()
            .UseGridTables()
            .UsePipeTables()
            .UseTaskLists()
            .UseEmphasisExtras()
            .UseAutoLinks()
            .UseMathematics()
            .UseGenericAttributes()
            .Build();
    }

    public string RenderToHtml(string markdown)
    {
        if (string.IsNullOrWhiteSpace(markdown))
            return string.Empty;

        // 1. Pre-process Obsidian Callouts (e.g. > [!NOTE] Title)
        var preprocessed = TransformObsidianCallouts(markdown);

        // 2. Pre-process Wikilinks [[Target|Display]] or [[Target]]
        preprocessed = TransformWikilinks(preprocessed);

        // 3. Render using Markdig
        var html = Markdown.ToHtml(preprocessed, _pipeline);

        return html;
    }

    public IReadOnlyList<TableOfContentItem> ExtractTableOfContents(string markdown)
    {
        if (string.IsNullOrWhiteSpace(markdown))
            return Array.Empty<TableOfContentItem>();

        var document = Markdown.Parse(markdown, _pipeline);
        var items = new List<TableOfContentItem>();

        foreach (var block in document)
        {
            if (block is HeadingBlock heading)
            {
                var text = ExtractInlineText(heading.Inline);
                if (!string.IsNullOrWhiteSpace(text))
                {
                    var slug = GenerateSlug(text);
                    items.Add(new TableOfContentItem(heading.Level, text.Trim(), slug));
                }
            }
        }

        return items;
    }

    public IReadOnlyList<string> ExtractTags(string markdown)
    {
        if (string.IsNullOrWhiteSpace(markdown))
            return Array.Empty<string>();

        // Match #tagname (must be preceded by start of line or whitespace, not a heading # H1)
        var tagRegex = new Regex(@"(?<=^|\s)#([a-zA-Z0-9_\-\/]+)(?=\s|$|[.,;!?:])", RegexOptions.Compiled | RegexOptions.Multiline);
        var matches = tagRegex.Matches(markdown);

        var tags = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (Match match in matches)
        {
            var tag = match.Groups[1].Value.Trim().ToLowerInvariant();
            // Ignore pure numbers or single special chars
            if (!string.IsNullOrEmpty(tag) && !int.TryParse(tag, out _))
            {
                tags.Add(tag);
            }
        }

        return tags.OrderBy(t => t).ToList();
    }

    public IReadOnlyList<string> ExtractWikilinks(string markdown)
    {
        if (string.IsNullOrWhiteSpace(markdown))
            return Array.Empty<string>();

        var wikilinkRegex = new Regex(@"\[\[(.*?)\]\]", RegexOptions.Compiled);
        var matches = wikilinkRegex.Matches(markdown);

        var links = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (Match match in matches)
        {
            var raw = match.Groups[1].Value;
            var parts = raw.Split('|');
            var target = parts[0].Trim();
            if (!string.IsNullOrEmpty(target))
            {
                links.Add(target);
            }
        }

        return links.OrderBy(l => l).ToList();
    }

    public NoteStats CalculateStats(string markdown)
    {
        return NoteStats.FromText(markdown);
    }

    private static string TransformObsidianCallouts(string markdown)
    {
        // Replace Obsidian callout syntax > [!TYPE] Title with custom markup or HTML block
        var calloutPattern = new Regex(@"^>\s*\[!([a-zA-Z]+)\]\s*(.*)$", RegexOptions.Multiline | RegexOptions.Compiled);
        return calloutPattern.Replace(markdown, match =>
        {
            var type = match.Groups[1].Value.ToLowerInvariant();
            var title = match.Groups[2].Value.Trim();
            if (string.IsNullOrEmpty(title))
            {
                title = char.ToUpperInvariant(type[0]) + type[1..];
            }
            return $"> <div class=\"obsidian-callout-header callout-{type}\"><span class=\"callout-icon\"></span> <strong class=\"callout-title\">{title}</strong></div>\n>";
        });
    }

    private static string TransformWikilinks(string markdown)
    {
        var wikilinkPattern = new Regex(@"\[\[(.*?)\]\]", RegexOptions.Compiled);
        return wikilinkPattern.Replace(markdown, match =>
        {
            var raw = match.Groups[1].Value;
            var parts = raw.Split('|');
            var target = parts[0].Trim();
            var display = parts.Length > 1 ? parts[1].Trim() : target;

            return $"<a href=\"#\" class=\"wikilink\" data-target=\"{System.Net.WebUtility.HtmlEncode(target)}\">[[{System.Net.WebUtility.HtmlEncode(display)}]]</a>";
        });
    }

    private static string ExtractInlineText(ContainerInline? inline)
    {
        if (inline == null) return string.Empty;
        var sb = new StringBuilder();

        foreach (var child in inline)
        {
            if (child is LiteralInline literal)
            {
                sb.Append(literal.Content.Text.Substring(literal.Content.Start, literal.Content.Length));
            }
            else if (child is ContainerInline subContainer)
            {
                sb.Append(ExtractInlineText(subContainer));
            }
        }

        return sb.ToString();
    }

    private static string GenerateSlug(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return "heading";
        var cleaned = Regex.Replace(text.ToLowerInvariant(), @"[^a-z0-9\s-]", "");
        cleaned = Regex.Replace(cleaned, @"\s+", "-").Trim('-');
        return string.IsNullOrEmpty(cleaned) ? "heading" : cleaned;
    }
}
