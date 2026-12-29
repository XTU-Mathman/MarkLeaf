using System.IO;
using System.Text;

namespace MarkLeaf.Services;

internal sealed class FileWatcherService : IDisposable
{
    private readonly Action<string, string> _onExternalChange;
    private readonly Dictionary<string, FileSystemWatcher> _watchers = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, DateTime> _selfWriteTimestamps = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, CancellationTokenSource> _debounceTimers = new(StringComparer.OrdinalIgnoreCase);

    public FileWatcherService(Action<string, string> onExternalChange)
    {
        _onExternalChange = onExternalChange;
    }

    public void RecordSelfWrite(string fullPath)
    {
        _selfWriteTimestamps[Path.GetFullPath(fullPath)] = DateTime.UtcNow;
    }

    public void Watch(string path)
    {
        if (string.IsNullOrWhiteSpace(path)) return;
        var fullPath = Path.GetFullPath(path);
        if (_watchers.ContainsKey(fullPath) || !File.Exists(fullPath)) return;

        var dir = Path.GetDirectoryName(fullPath);
        if (string.IsNullOrEmpty(dir)) return;
        var name = Path.GetFileName(fullPath);

        var watcher = new FileSystemWatcher(dir, name)
        {
            NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.Size | NotifyFilters.FileName,
            EnableRaisingEvents = true,
        };

        FileSystemEventHandler onChanged = (_, _) => ScheduleReload(fullPath);
        watcher.Changed += onChanged;
        watcher.Created += onChanged;
        _watchers[fullPath] = watcher;
    }

    public void Unwatch(string path)
    {
        if (string.IsNullOrWhiteSpace(path)) return;
        var fullPath = Path.GetFullPath(path);
        if (_watchers.Remove(fullPath, out var watcher))
        {
            watcher.EnableRaisingEvents = false;
            watcher.Dispose();
        }
    }

    private void ScheduleReload(string fullPath)
    {
        if (_selfWriteTimestamps.TryGetValue(fullPath, out var lastWrite) &&
            (DateTime.UtcNow - lastWrite).TotalMilliseconds < 700)
        {
            return;
        }

        if (_debounceTimers.TryGetValue(fullPath, out var prev))
        {
            prev.Cancel();
            prev.Dispose();
        }

        var cts = new CancellationTokenSource();
        _debounceTimers[fullPath] = cts;
        var token = cts.Token;

        Task.Run(async () =>
        {
            try
            {
                await Task.Delay(220, token);
                if (!File.Exists(fullPath)) return;
                await using var stream = new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
                using var reader = new StreamReader(stream, Encoding.UTF8);
                var content = await reader.ReadToEndAsync(token);
                _onExternalChange(fullPath, content);
            }
            catch
            {
                // ignore cancelled or transient IO errors
            }
        }, token);
    }

    public void Dispose()
    {
        foreach (var watcher in _watchers.Values)
        {
            watcher.EnableRaisingEvents = false;
            watcher.Dispose();
        }
        _watchers.Clear();

        foreach (var cts in _debounceTimers.Values)
        {
            cts.Cancel();
            cts.Dispose();
        }
        _debounceTimers.Clear();
    }
}
