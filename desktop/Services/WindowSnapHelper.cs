using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;

namespace MarkLeaf.Services;

/// <summary>
/// Multi-monitor DPI-aware window snap presets (Left / Right / Comfort Center / Maximize).
/// </summary>
internal static class WindowSnapHelper
{
    private const uint MonitorDefaultToNearest = 2;

    [StructLayout(LayoutKind.Sequential)]
    private struct RectNative
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MonitorInfo
    {
        public int cbSize;
        public RectNative rcMonitor;
        public RectNative rcWork;
        public uint dwFlags;
    }

    [DllImport("user32.dll")]
    private static extern nint MonitorFromWindow(nint hwnd, uint dwFlags);

    [DllImport("user32.dll")]
    private static extern bool GetMonitorInfo(nint hMonitor, ref MonitorInfo lpmi);

    public static void ApplyPreset(Window window, string preset)
    {
        if (preset == "maximize")
        {
            window.WindowState = window.WindowState == WindowState.Maximized
                ? WindowState.Normal
                : WindowState.Maximized;
            return;
        }

        var work = GetCurrentMonitorWorkArea(window);
        window.WindowState = WindowState.Normal;

        switch (preset)
        {
            case "left":
                window.Left = work.Left;
                window.Top = work.Top;
                window.Width = Math.Max(window.MinWidth, Math.Floor(work.Width / 2));
                window.Height = work.Height;
                break;

            case "right":
                var halfW = Math.Max(window.MinWidth, Math.Floor(work.Width / 2));
                window.Left = work.Left + (work.Width - halfW);
                window.Top = work.Top;
                window.Width = halfW;
                window.Height = work.Height;
                break;

            case "center":
                var targetW = Math.Min(1020, Math.Max(window.MinWidth, work.Width * 0.72));
                var targetH = Math.Min(860, Math.Max(window.MinHeight, work.Height * 0.88));
                window.Width = Math.Round(targetW);
                window.Height = Math.Round(targetH);
                window.Left = Math.Round(work.Left + (work.Width - window.Width) / 2);
                window.Top = Math.Round(work.Top + (work.Height - window.Height) / 2);
                break;
        }
    }

    private static Rect GetCurrentMonitorWorkArea(Window window)
    {
        try
        {
            var hwnd = new WindowInteropHelper(window).Handle;
            if (hwnd != 0)
            {
                var hMon = MonitorFromWindow(hwnd, MonitorDefaultToNearest);
                var info = new MonitorInfo { cbSize = Marshal.SizeOf<MonitorInfo>() };
                if (hMon != 0 && GetMonitorInfo(hMon, ref info))
                {
                    var dpi = VisualTreeHelper.GetDpi(window);
                    return new Rect(
                        info.rcWork.Left / dpi.DpiScaleX,
                        info.rcWork.Top / dpi.DpiScaleY,
                        (info.rcWork.Right - info.rcWork.Left) / dpi.DpiScaleX,
                        (info.rcWork.Bottom - info.rcWork.Top) / dpi.DpiScaleY);
                }
            }
        }
        catch
        {
            // fallback below
        }
        return SystemParameters.WorkArea;
    }
}
