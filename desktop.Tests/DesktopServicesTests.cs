using System.IO;
using MarkLeaf.Services;
using Xunit;

namespace MarkLeaf.Tests;

public class DesktopServicesTests : IDisposable
{
    private readonly string _tempDir;

    public DesktopServicesTests()
    {
        _tempDir = Path.Combine(Path.GetTempPath(), $"markleaf-tests-{Guid.NewGuid():N}");
        Directory.CreateDirectory(_tempDir);
    }

    public void Dispose()
    {
        try
        {
            if (Directory.Exists(_tempDir)) Directory.Delete(_tempDir, recursive: true);
        }
        catch
        {
            // ignore cleanup errors
        }
    }

    [Fact]
    public void FolderScanner_ScansMarkdownAndSkipsIgnoredDirectories()
    {
        Directory.CreateDirectory(Path.Combine(_tempDir, "docs"));
        Directory.CreateDirectory(Path.Combine(_tempDir, "node_modules", "pkg"));
        Directory.CreateDirectory(Path.Combine(_tempDir, ".git"));
        Directory.CreateDirectory(Path.Combine(_tempDir, "empty-dir"));

        File.WriteAllText(Path.Combine(_tempDir, "README.md"), "# Root");
        File.WriteAllText(Path.Combine(_tempDir, "ignore.png"), "binary");
        File.WriteAllText(Path.Combine(_tempDir, "docs", "guide.md"), "# Guide");
        File.WriteAllText(Path.Combine(_tempDir, "node_modules", "pkg", "readme.md"), "# Ignored");
        File.WriteAllText(Path.Combine(_tempDir, ".git", "notes.md"), "# Ignored");

        var scan = FolderScanner.Scan(_tempDir);

        Assert.NotNull(scan);
        Assert.Equal(2, scan!.tree.Count);
        // Directories sorted before files
        Assert.True(scan.tree[0].isDir);
        Assert.Equal("docs", scan.tree[0].name);
        Assert.Single(scan.tree[0].children!);
        Assert.Equal("guide.md", scan.tree[0].children![0].name);
        Assert.False(scan.tree[1].isDir);
        Assert.Equal("README.md", scan.tree[1].name);
        Assert.False(scan.truncated);
    }

    [Fact]
    public void FolderScanner_ResolvesParentDirectoryWhenGivenFilePath()
    {
        var file = Path.Combine(_tempDir, "single.md");
        File.WriteAllText(file, "# Hello");

        var scan = FolderScanner.Scan(file);
        Assert.NotNull(scan);
        Assert.Equal(_tempDir, scan!.rootPath);
        Assert.Single(scan.tree);
    }

    [Fact]
    public void FolderScanner_ReturnsNullForMissingPath()
    {
        var missing = Path.Combine(_tempDir, "does-not-exist");
        Assert.Null(FolderScanner.Scan(missing));
    }

    [Fact]
    public void FolderSearcher_FindsMatchesAcrossSubfoldersCaseInsensitively()
    {
        Directory.CreateDirectory(Path.Combine(_tempDir, "sub"));
        File.WriteAllText(Path.Combine(_tempDir, "alpha.md"), "Line 1\nMarkLeaf is lightweight\nLine 3");
        File.WriteAllText(Path.Combine(_tempDir, "sub", "beta.markdown"), "No match here\nTry MARKLEAF search");
        File.WriteAllText(Path.Combine(_tempDir, "other.js"), "markleaf should not be searched in js");

        var result = FolderSearcher.Search(_tempDir, "markleaf");

        Assert.Equal(2, result.totalMatches);
        Assert.Equal(2, result.files.Count);
        Assert.False(result.truncated);

        var alpha = Assert.Single(result.files, f => f.name == "alpha.md");
        Assert.Equal(2, alpha.matches[0].line);
        Assert.Contains("MarkLeaf", alpha.matches[0].preview);

        var beta = Assert.Single(result.files, f => f.name == "beta.markdown");
        Assert.Equal(2, beta.matches[0].line);
        Assert.Equal(Path.Combine("sub", "beta.markdown"), beta.relativePath);
    }

    [Fact]
    public void FolderSearcher_ReturnsEmptyForBlankQuery()
    {
        File.WriteAllText(Path.Combine(_tempDir, "a.md"), "hello world");
        var res = FolderSearcher.Search(_tempDir, "   ");
        Assert.Empty(res.files);
        Assert.Equal(0, res.totalMatches);
    }

    [Theory]
    [InlineData("0.3.0", "0.4.0", -1)]
    [InlineData("v0.10.0", "v0.4.0", 1)]
    [InlineData("v0.4.0", "0.4.0", 0)]
    [InlineData("1.0.0-rc.1", "1.0.0", 0)]
    public void UpdateChecker_CompareSemver_Works(string a, string b, int expected)
    {
        Assert.Equal(expected, UpdateChecker.CompareSemver(a, b));
    }

    [Fact]
    public void AppLogger_WritesLogFileWithoutThrowing()
    {
        var logDir = Path.Combine(_tempDir, "logs");
        AppLogger.Info("Boot ok", logDir);
        AppLogger.Error("Sample error", new InvalidOperationException("boom"), logDir);

        var logPath = Path.Combine(logDir, "app.log");
        Assert.True(File.Exists(logPath));
        var content = File.ReadAllText(logPath);
        Assert.Contains("[INFO] Boot ok", content);
        Assert.Contains("[ERROR] Sample error", content);
        Assert.Contains("InvalidOperationException: boom", content);
    }
}
