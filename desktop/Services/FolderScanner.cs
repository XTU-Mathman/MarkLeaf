using System.IO;
using System.Windows;
using Microsoft.Win32;

namespace MarkLeaf.Services;

internal sealed record FolderNode(
    string name,
    string path,
    bool isDir,
    List<FolderNode>? children = null);

internal sealed record FolderScanResult(
    string rootPath,
    string rootName,
    List<FolderNode> tree,
    bool truncated);

internal static class FolderScanner
{
    private const int MaxDepth = 5;
    private const int MaxFiles = 600;

    private static readonly HashSet<string> SupportedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".md", ".markdown", ".mdown", ".mkd", ".txt",
    };

    private static readonly HashSet<string> IgnoredDirs = new(StringComparer.OrdinalIgnoreCase)
    {
        ".git", ".svn", ".hg", "node_modules", "bin", "obj", ".vs", ".vscode", ".idea", "dist", "build", "target", "__pycache__",
    };

    public static FolderScanResult? PickAndScan(Window owner)
    {
        var dialog = new OpenFolderDialog
        {
            Title = "选择 Markdown 文件夹",
            Multiselect = false,
        };
        if (dialog.ShowDialog(owner) != true || string.IsNullOrWhiteSpace(dialog.FolderName))
        {
            return null;
        }
        return Scan(dialog.FolderName);
    }

    public static FolderScanResult? Scan(string path)
    {
        if (string.IsNullOrWhiteSpace(path)) return null;
        var full = Path.GetFullPath(path);
        if (File.Exists(full))
        {
            full = Path.GetDirectoryName(full) ?? full;
        }
        if (!Directory.Exists(full)) return null;

        var counter = 0;
        var truncated = false;
        var tree = ScanDirectory(full, 0, ref counter, ref truncated);
        var rootName = Path.GetFileName(full.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar));
        if (string.IsNullOrWhiteSpace(rootName)) rootName = full;

        return new FolderScanResult(full, rootName, tree, truncated);
    }

    private static List<FolderNode> ScanDirectory(string dirPath, int depth, ref int fileCount, ref bool truncated)
    {
        var result = new List<FolderNode>();
        if (depth > MaxDepth || truncated) return result;

        try
        {
            var dirs = Directory.EnumerateDirectories(dirPath)
                .OrderBy(Path.GetFileName, StringComparer.OrdinalIgnoreCase);

            foreach (var subDir in dirs)
            {
                if (fileCount >= MaxFiles)
                {
                    truncated = true;
                    break;
                }
                var name = Path.GetFileName(subDir);
                if (string.IsNullOrEmpty(name) || name.StartsWith('.') || IgnoredDirs.Contains(name))
                {
                    continue;
                }
                var children = ScanDirectory(subDir, depth + 1, ref fileCount, ref truncated);
                if (children.Count > 0)
                {
                    result.Add(new FolderNode(name, subDir, true, children));
                }
            }

            var files = Directory.EnumerateFiles(dirPath)
                .OrderBy(Path.GetFileName, StringComparer.OrdinalIgnoreCase);

            foreach (var file in files)
            {
                if (fileCount >= MaxFiles)
                {
                    truncated = true;
                    break;
                }
                var ext = Path.GetExtension(file);
                if (!SupportedExtensions.Contains(ext)) continue;
                var name = Path.GetFileName(file);
                if (string.IsNullOrEmpty(name) || name.StartsWith('.')) continue;
                fileCount++;
                result.Add(new FolderNode(name, file, false));
            }
        }
        catch
        {
            // skip unreadable folders (permissions, reparse points, etc.)
        }

        return result;
    }
}
