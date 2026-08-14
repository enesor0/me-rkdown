namespace MeRkdown.Application.DTOs;

public record GraphNodeDto(string Id, string Title, string? FolderId, int WordCount, IReadOnlyList<string> Tags);
public record GraphLinkDto(string Source, string Target, string Type);
public record VaultGraphDto(IReadOnlyList<GraphNodeDto> Nodes, IReadOnlyList<GraphLinkDto> Links);
