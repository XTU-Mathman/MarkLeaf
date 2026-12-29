using System.IO;
using System.Text.Json;
using System.Windows;

namespace MarkLeaf.Services;

internal sealed class WindowStateStore
{
    public string StateDir { get; }
    private readonly string _windowStatePath;

    public WindowStateStore()
    {
        StateDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "MarkLeaf");
        _windowStatePath = Path.Combine(StateDir, "window.json");
    }

    public void Restore(Window window)
    {
        try
        {
            if (!File.Exists(_windowStatePath)) return;
            var json = File.ReadAllText(_windowStatePath);
            var state = JsonSerializer.Deserialize<WindowStateData>(json);
            if (state is null) return;
            if (state.Width >= 520) window.Width = state.Width;
            if (state.Height >= 380) window.Height = state.Height;
            if (state.Left >= -20 && state.Top >= -20)
            {
                window.WindowStartupLocation = WindowStartupLocation.Manual;
                window.Left = state.Left;
                window.Top = state.Top;
            }
            if (state.Maximized) window.WindowState = WindowState.Maximized;
        }
        catch
        {
            // ignore corrupt window state
        }
    }

    public void Save(Window window)
    {
        try
        {
            Directory.CreateDirectory(StateDir);
            var bounds = window.WindowState == WindowState.Maximized
                ? window.RestoreBounds
                : new Rect(window.Left, window.Top, window.Width, window.Height);
            var data = new WindowStateData(
                bounds.Left,
                bounds.Top,
                bounds.Width,
                bounds.Height,
                window.WindowState == WindowState.Maximized);
            File.WriteAllText(_windowStatePath, JsonSerializer.Serialize(data));
        }
        catch
        {
            // ignore write errors
        }
    }

    private sealed record WindowStateData(double Left, double Top, double Width, double Height, bool Maximized);
}
