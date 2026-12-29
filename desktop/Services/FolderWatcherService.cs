using System.IO;

namespace MarkLeaf.Services;

internal sealed class FolderWatcherService : IDisposable
{
    private static readonly HashSet<string> SupportedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".md", ".markdown", ".mdown", ".mkd", ".txt",
    };

    private static readonly HashSet<string> IgnoredSegments = new(StringComparer.OrdinalIgnoreCase)
    {
        ".git", ".svn", ".hg", "node_modules", "bin", "obj", ".vs", ".vscode", ".idea", "dist", "build", "target",
    };

    private readonly Action<FolderScanResult> _onFolderChanged;
    private FileSystemWatcher? _watcher;
    private string? _rootPath;
    private CancellationTokenSource? _debounceCts;

    public FolderWatcherService(Action<FolderScanResult> onFolderChanged)
    {
        _onFolderChanged = onFolderChanged;
    }

    public void Watch(string? rootPath)
    {
        Stop();
        if (string.IsNullOrWhiteSpace(rootPath)) return;
        var full = Path.GetFullPath(rootPath);
        if (!Directory.Exists(full)) return;

        try
        {
            _rootPath = full;
            var watcher = new FileSystemWatcher(full)
            {
                IncludeSubdirectories = true,
                NotifyFilter = NotifyFilters.FileName | NotifyFilters.DirectoryName,
                EnableRaisingEvents = true,
            };

            FileSystemEventHandler onEvent = (_, e) =>
            {
                if (ShouldTrigger(e.FullPath)) ScheduleRescan();
            };
            RenamedEventHandler onRenamed = (_, e) =>
            {
                if (ShouldTrigger(e.OldFullPath) || ShouldTrigger(e.FullPath)) ScheduleRescan();
            };

            watcher.Created += onEvent;
            watcher.Deleted += onEvent;
            watcher.Renamed += onRenamed;
            _watcher = watcher;
        }
        catch (Exception ex)
        {
            AppLogger.Error($"FolderWatcherService failed to watch {full}", ex);
        }
    }

    public void Stop()
    {
        _debounceCts?.Cancel();
        _debounceCts?.Dispose();
        _debounceCts = null;

        if (_watcher is not null)
        {
            _watcher.EnableRaisingEvents = false;
            _watcher.Dispose();
            _watcher = null;
        }
        _rootPath = null;
    }

    private bool ShouldTrigger(string fullPath)
    {
        if (string.IsNullOrWhiteSpace(fullPath) || string.IsNullOrWhiteSpace(_rootPath)) return false;
        var rel = Path.GetRelativePath(_rootPath, fullPath);
        var parts = rel.Split([Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar], StringSplitOptions.RemoveEmptyEntries);
        foreach (var seg in parts)
        {
            if (seg.StartsWith('.') || IgnoredSegments.Contains(seg)) return false;
        }
        var ext = Path.GetExtension(fullPath);
        // Trigger for markdown files or directory creation/deletion (no extension)
        return string.IsNullOrEmpty(ext) || SupportedExtensions.Contains(ext);
    }

    private void ScheduleRescan()
    {
        var root = _rootPath;
        if (string.IsNullOrWhiteSpace(root)) return;

        _debounceCts?.Cancel();
        _debounceCts?.Dispose();
        var cts = new CancellationTokenSource();
        _debounceCts = cts;
        var token = cts.Token;

        Task.Run(async () =>
        {
            try
            {
                await Task.Delay(450, token);
                var scan = FolderScanner.Scan(root);
                if (scan is not null && !token.IsCancellationRequested)
                {
                    _onFolderChanged(scan);
                }
            }
            catch
            {
                // ignore cancelled
            }
        }, token);
    }

    public void Dispose() => Stop();
}
