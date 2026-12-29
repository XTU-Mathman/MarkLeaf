using System.IO;
using System.Text;

namespace MarkLeaf.Services;

internal sealed record FolderSearchLineMatch(
    int line,
    string preview,
    int matchStart,
    int matchLength);

internal sealed record FolderSearchFileHit(
    string path,
    string name,
    string relativePath,
    List<FolderSearchLineMatch> matches);

internal sealed record FolderSearchResult(
    string rootPath,
    string query,
    List<FolderSearchFileHit> files,
    int totalMatches,
    bool truncated);

internal static class FolderSearcher
{
    private const int DefaultMaxMatches = 120;
    private const int MaxMatchesPerFile = 12;
    private const long MaxSearchableFileBytes = 2 * 1024 * 1024; // 2 MB

    public static FolderSearchResult Search(string rootPath, string query, int maxMatches = DefaultMaxMatches)
    {
        var trimmed = query?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(rootPath) || string.IsNullOrEmpty(trimmed))
        {
            return new FolderSearchResult(rootPath ?? string.Empty, trimmed, [], 0, false);
        }

        var scan = FolderScanner.Scan(rootPath);
        if (scan is null)
        {
            return new FolderSearchResult(rootPath, trimmed, [], 0, false);
        }

        var fileHits = new List<FolderSearchFileHit>();
        var totalMatches = 0;
        var truncated = false;

        foreach (var filePath in FlattenFiles(scan.tree))
        {
            if (totalMatches >= maxMatches)
            {
                truncated = true;
                break;
            }

            try
            {
                var info = new FileInfo(filePath);
                if (!info.Exists || info.Length > MaxSearchableFileBytes) continue;

                var matches = new List<FolderSearchLineMatch>();
                using var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
                using var reader = new StreamReader(stream, Encoding.UTF8);

                var lineNo = 0;
                while (reader.ReadLine() is { } line)
                {
                    lineNo++;
                    var idx = line.IndexOf(trimmed, StringComparison.OrdinalIgnoreCase);
                    if (idx < 0) continue;

                    var (preview, start) = BuildPreviewSnippet(line, idx, trimmed.Length);
                    matches.Add(new FolderSearchLineMatch(lineNo, preview, start, trimmed.Length));
                    totalMatches++;

                    if (matches.Count >= MaxMatchesPerFile || totalMatches >= maxMatches)
                    {
                        if (totalMatches >= maxMatches) truncated = true;
                        break;
                    }
                }

                if (matches.Count > 0)
                {
                    var rel = Path.GetRelativePath(scan.rootPath, filePath);
                    fileHits.Add(new FolderSearchFileHit(
                        filePath,
                        Path.GetFileName(filePath),
                        rel,
                        matches));
                }
            }
            catch
            {
                // skip unreadable files
            }
        }

        return new FolderSearchResult(scan.rootPath, trimmed, fileHits, totalMatches, truncated);
    }

    private static IEnumerable<string> FlattenFiles(IEnumerable<FolderNode> nodes)
    {
        foreach (var node in nodes)
        {
            if (node.isDir && node.children is not null)
            {
                foreach (var child in FlattenFiles(node.children))
                {
                    yield return child;
                }
            }
            else if (!node.isDir)
            {
                yield return node.path;
            }
        }
    }

    private static (string preview, int matchStart) BuildPreviewSnippet(string line, int idx, int len)
    {
        const int radius = 42;
        var sliceStart = Math.Max(0, idx - radius);
        var sliceEnd = Math.Min(line.Length, idx + len + radius);

        var prefix = sliceStart > 0 ? "…" : string.Empty;
        var suffix = sliceEnd < line.Length ? "…" : string.Empty;
        var snippet = $"{prefix}{line[sliceStart..sliceEnd]}{suffix}";
        var adjustedStart = (idx - sliceStart) + prefix.Length;
        return (snippet, adjustedStart);
    }
}
