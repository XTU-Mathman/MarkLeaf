using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using MarkLeaf.Services;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace MarkLeaf;

public partial class MainWindow : Window
{
    private const string AppHostName = "markleaf.local";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    private readonly string[] _startupFiles;
    private readonly WindowStateStore _windowState = new();
    private readonly FileWatcherService _watcherService;
    private readonly FolderWatcherService _folderWatcherService;
    private readonly Dictionary<string, string> _mappedAssetDirs = new(StringComparer.OrdinalIgnoreCase);
    private bool _webReady;

    [DllImport("user32.dll")]
    private static extern bool ReleaseCapture();

    [DllImport("user32.dll")]
    private static extern nint SendMessage(nint hWnd, int msg, nint wParam, nint lParam);

    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out WinPoint lpPoint);

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int vKey);

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(nint hwnd, int attr, ref int attrValue, int attrSize);

    [StructLayout(LayoutKind.Sequential)]
    private struct WinPoint
    {
        public int X;
        public int Y;
    }

    private const int VkLButton = 0x01;
    private const int WmNcLButtonDown = 0xA1;
    private const int HtCaption = 0x2;
    private const int HtLeft = 10;
    private const int HtRight = 11;
    private const int HtTop = 12;
    private const int HtTopLeft = 13;
    private const int HtTopRight = 14;
    private const int HtBottom = 15;
    private const int HtBottomLeft = 16;
    private const int HtBottomRight = 17;
    private const int DwmwaUseImmersiveDarkMode = 20;
    private const int DwmwaWindowCornerPreference = 33;
    private const int DwmwcpRound = 2;

    public MainWindow(string[] startupFiles)
    {
        InitializeComponent();
        _startupFiles = startupFiles;
        _watcherService = new FileWatcherService((path, content) =>
            EmitEvent("fileChanged", new { path, content }));
        _folderWatcherService = new FolderWatcherService(scan =>
            EmitEvent("folderChanged", scan));

        _windowState.Restore(this);
        SyncResizeBorderMargin();

        Loaded += OnWindowLoaded;
        StateChanged += OnWindowStateChanged;
        Closing += OnWindowClosing;
    }

    private void SyncResizeBorderMargin()
    {
        // Keep a thin 4px outer border for native WPF WindowChrome resize hit-testing when normal,
        // and remove it when maximized for full-bleed screen edges.
        WebView.Margin = WindowState == WindowState.Maximized
            ? new Thickness(0)
            : new Thickness(4);
    }

    private void OnWindowStateChanged(object? sender, EventArgs e)
    {
        SyncResizeBorderMargin();
        EmitEvent("windowStateChanged", new { isMaximized = WindowState == WindowState.Maximized });
    }

    private async void OnWindowLoaded(object sender, RoutedEventArgs e)
    {
        try
        {
            var hwnd = new WindowInteropHelper(this).Handle;
            if (hwnd != 0)
            {
                var round = DwmwcpRound;
                DwmSetWindowAttribute(hwnd, DwmwaWindowCornerPreference, ref round, sizeof(int));
            }

            var userDataDir = Path.Combine(_windowState.StateDir, "WebView2");
            Directory.CreateDirectory(userDataDir);

            var env = await CoreWebView2Environment.CreateAsync(null, userDataDir);
            await WebView.EnsureCoreWebView2Async(env);

            var core = WebView.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = false;
            core.Settings.AreDevToolsEnabled = true;

            core.WebMessageReceived += OnWebMessageReceived;
            core.NavigationStarting += (_, args) =>
            {
                if (Uri.TryCreate(args.Uri, UriKind.Absolute, out var uri) &&
                    (uri.Scheme == "http" || uri.Scheme == "https") &&
                    !string.Equals(uri.Host, AppHostName, StringComparison.OrdinalIgnoreCase) &&
                    !uri.Host.EndsWith(".markleaf-assets", StringComparison.OrdinalIgnoreCase))
                {
                    args.Cancel = true;
                    OpenUrlInBrowser(args.Uri);
                }
            };

            core.NewWindowRequested += (_, args) =>
            {
                args.Handled = true;
                OpenUrlInBrowser(args.Uri);
            };

            core.DOMContentLoaded += (_, _) =>
            {
                _webReady = true;
                EmitEvent("windowStateChanged", new { isMaximized = WindowState == WindowState.Maximized });
                if (_startupFiles.Length > 0)
                {
                    OpenFilesFromHost(_startupFiles);
                }
            };

            var webRoot = ResolveWebRoot();
            if (webRoot is not null)
            {
                core.SetVirtualHostNameToFolderMapping(
                    AppHostName,
                    webRoot,
                    CoreWebView2HostResourceAccessKind.Allow);
                WebView.Source = new Uri($"https://{AppHostName}/index.html");
            }
            else
            {
                WebView.NavigateToString(
                    "<html><body style='font-family:Segoe UI;padding:40px;background:#f8f4ec;color:#2c2924'>" +
                    "<h2>MarkLeaf 前端资源未找到</h2>" +
                    "<p>请先在 web/ 目录运行 <code>npm run build</code> 构建界面资源。</p>" +
                    "</body></html>");
            }
        }
        catch (Exception ex)
        {
            AppLogger.Error("WebView2 initialization failed", ex);
            MessageBox.Show(
                $"初始化 WebView2 失败：{ex.Message}",
                "MarkLeaf 启动错误",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
        }
    }

    private static string? ResolveWebRoot()
    {
        var baseDir = AppContext.BaseDirectory;
        var bundled = Path.Combine(baseDir, "web");
        if (File.Exists(Path.Combine(bundled, "index.html"))) return bundled;

        var candidate = Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "web", "dist"));
        if (File.Exists(Path.Combine(candidate, "index.html"))) return candidate;

        return null;
    }

    private async void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        var id = 0;
        try
        {
            using var doc = JsonDocument.Parse(e.TryGetWebMessageAsString());
            var root = doc.RootElement;
            id = root.GetProperty("id").GetInt32();
            var method = root.GetProperty("method").GetString() ?? "";
            var args = root.TryGetProperty("args", out var a) ? a : default;

            object? result = method switch
            {
                "openFileDialog" => HandleOpenFileDialog(),
                "openFolderDialog" => FolderScanner.PickAndScan(this),
                "listFolder" => HandleListFolder(args),
                "searchFolder" => await HandleSearchFolderAsync(args),
                "watchFolder" => HandleWatchFolder(args),
                "unwatchFolder" => HandleUnwatchFolder(),
                "readFile" => await HandleReadFileAsync(args),
                "saveFile" => HandleSaveFile(args),
                "saveFileAs" => HandleSaveFileAs(args),
                "exportPdf" => await HandleExportPdfAsync(args),
                "checkForUpdate" => await UpdateChecker.CheckAsync(),
                "openLogsFolder" => HandleOpenLogsFolder(),
                "getWindowsIntegrationStatus" => WindowsIntegration.GetStatus(),
                "setWindowsIntegration" => HandleSetWindowsIntegration(args),
                "openExternal" => HandleOpenExternal(args),
                "resolveLocalAsset" => HandleResolveLocalAsset(args),
                "windowAction" => HandleWindowAction(args),
                "windowDrag" => HandleWindowDrag(),
                "windowResize" => HandleWindowResize(args),
                "snapWindow" => HandleSnapWindow(args),
                "setTitleBarTheme" => HandleSetTitleBarTheme(args),
                "watchFile" => HandleWatchFile(args),
                "unwatchFile" => HandleUnwatchFile(args),
                _ => throw new NotSupportedException($"Unknown method: {method}"),
            };

            SendRpcResponse(id, result, null);
        }
        catch (Exception ex)
        {
            AppLogger.Error($"RPC error in method", ex);
            SendRpcResponse(id, null, ex.Message);
        }
    }

    private void SendRpcResponse(int id, object? result, string? error)
    {
        if (WebView.CoreWebView2 is null) return;
        var payload = error is null
            ? JsonSerializer.Serialize(new { id, result }, JsonOptions)
            : JsonSerializer.Serialize(new { id, error }, JsonOptions);
        Dispatcher.Invoke(() => WebView.CoreWebView2.PostWebMessageAsString(payload));
    }

    private void EmitEvent(string eventName, object payload)
    {
        if (!_webReady || WebView.CoreWebView2 is null) return;
        var message = JsonSerializer.Serialize(new { @event = eventName, payload }, JsonOptions);
        Dispatcher.Invoke(() => WebView.CoreWebView2.PostWebMessageAsString(message));
    }

    public void OpenFilesFromHost(IEnumerable<string> paths)
    {
        var files = new List<object>();
        foreach (var rawPath in paths)
        {
            try
            {
                var fullPath = Path.GetFullPath(rawPath);
                if (!File.Exists(fullPath)) continue;
                files.Add(new
                {
                    path = fullPath,
                    name = Path.GetFileName(fullPath),
                    content = File.ReadAllText(fullPath, Encoding.UTF8),
                });
            }
            catch
            {
                // skip unreadable file
            }
        }
        if (files.Count > 0)
        {
            EmitEvent("openFiles", files);
        }
    }

    private object? HandleOpenFileDialog()
    {
        var dialog = new OpenFileDialog
        {
            Title = "打开 Markdown 文档",
            Filter = "Markdown 文档 (*.md;*.markdown;*.mdown;*.mkd;*.txt)|*.md;*.markdown;*.mdown;*.mkd;*.txt|所有文件 (*.*)|*.*",
            Multiselect = false,
        };
        if (dialog.ShowDialog(this) != true) return null;

        var fullPath = Path.GetFullPath(dialog.FileName);
        return new
        {
            path = fullPath,
            name = Path.GetFileName(fullPath),
            content = File.ReadAllText(fullPath, Encoding.UTF8),
        };
    }

    private static object? HandleListFolder(JsonElement args)
    {
        var path = args.GetProperty("path").GetString();
        return string.IsNullOrWhiteSpace(path) ? null : FolderScanner.Scan(path);
    }

    private static Task<object?> HandleSearchFolderAsync(JsonElement args)
    {
        var rootPath = args.GetProperty("rootPath").GetString() ?? "";
        var query = args.GetProperty("query").GetString() ?? "";
        return Task.Run<object?>(() => FolderSearcher.Search(rootPath, query));
    }

    private object? HandleWatchFolder(JsonElement args)
    {
        var rootPath = args.GetProperty("rootPath").GetString();
        _folderWatcherService.Watch(rootPath);
        return null;
    }

    private object? HandleUnwatchFolder()
    {
        _folderWatcherService.Stop();
        return null;
    }

    private static object? HandleOpenLogsFolder()
    {
        Directory.CreateDirectory(AppLogger.LogsDir);
        AppLogger.Info("Opened diagnostic logs folder from UI.");
        Process.Start(new ProcessStartInfo("explorer.exe", $"\"{AppLogger.LogsDir}\"")
        {
            UseShellExecute = true,
        });
        return null;
    }

    private static Task<object?> HandleReadFileAsync(JsonElement args)
    {
        var path = args.GetProperty("path").GetString();
        if (string.IsNullOrWhiteSpace(path)) return Task.FromResult<object?>(null);

        return Task.Run<object?>(() =>
        {
            var fullPath = Path.GetFullPath(path);
            if (!File.Exists(fullPath)) return null;
            var info = new FileInfo(fullPath);
            if (info.Length > 30L * 1024 * 1024)
            {
                throw new InvalidOperationException("文件超过 30 MB，为防止内存耗尽暂不直接打开。");
            }
            return new
            {
                path = fullPath,
                name = Path.GetFileName(fullPath),
                content = File.ReadAllText(fullPath, Encoding.UTF8),
            };
        });
    }

    private object HandleSaveFile(JsonElement args)
    {
        var path = args.GetProperty("path").GetString();
        var content = args.GetProperty("content").GetString() ?? "";
        if (string.IsNullOrWhiteSpace(path)) return false;

        var fullPath = Path.GetFullPath(path);
        _watcherService.RecordSelfWrite(fullPath);
        File.WriteAllText(fullPath, content, new UTF8Encoding(false));
        return true;
    }

    private object? HandleSaveFileAs(JsonElement args)
    {
        var suggested = args.TryGetProperty("suggestedName", out var s) ? s.GetString() ?? "untitled.md" : "untitled.md";
        var content = args.GetProperty("content").GetString() ?? "";
        var dialog = new SaveFileDialog
        {
            Title = "保存 Markdown 文档",
            FileName = suggested,
            Filter = "Markdown 文档 (*.md)|*.md|纯文本 (*.txt)|*.txt|所有文件 (*.*)|*.*",
        };
        if (dialog.ShowDialog(this) != true) return null;

        var fullPath = Path.GetFullPath(dialog.FileName);
        _watcherService.RecordSelfWrite(fullPath);
        File.WriteAllText(fullPath, content, new UTF8Encoding(false));
        return new
        {
            path = fullPath,
            name = Path.GetFileName(fullPath),
        };
    }

    private async Task<object?> HandleExportPdfAsync(JsonElement args)
    {
        if (WebView.CoreWebView2 is null) return null;

        var suggested = args.TryGetProperty("suggestedName", out var s)
            ? s.GetString() ?? "document"
            : "document";
        if (!suggested.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
        {
            suggested += ".pdf";
        }

        var dialog = new SaveFileDialog
        {
            Title = "导出为 PDF",
            FileName = suggested,
            Filter = "PDF 文档 (*.pdf)|*.pdf",
            DefaultExt = ".pdf",
        };
        if (dialog.ShowDialog(this) != true) return null;

        var savePath = Path.GetFullPath(dialog.FileName);
        var settings = WebView.CoreWebView2.Environment.CreatePrintSettings();
        settings.ShouldPrintBackgrounds = true;
        settings.ShouldPrintHeaderAndFooter = false;
        settings.MarginTop = 0.45;
        settings.MarginBottom = 0.45;
        settings.MarginLeft = 0.45;
        settings.MarginRight = 0.45;

        var ok = await WebView.CoreWebView2.PrintToPdfAsync(savePath, settings);
        return new { ok, path = savePath };
    }

    private static object HandleSetWindowsIntegration(JsonElement args)
    {
        if (args.TryGetProperty("contextMenu", out var ctx))
        {
            WindowsIntegration.SetContextMenu(ctx.GetBoolean());
        }
        if (args.TryGetProperty("fileAssociation", out var fa))
        {
            WindowsIntegration.SetFileAssociation(fa.GetBoolean());
        }
        return WindowsIntegration.GetStatus();
    }

    private static object? HandleOpenExternal(JsonElement args)
    {
        var url = args.GetProperty("url").GetString();
        if (!string.IsNullOrWhiteSpace(url)) OpenUrlInBrowser(url);
        return null;
    }

    private object? HandleResolveLocalAsset(JsonElement args)
    {
        var docPath = args.GetProperty("docPath").GetString();
        var relativeSrc = args.GetProperty("relativeSrc").GetString();
        if (string.IsNullOrWhiteSpace(docPath) || string.IsNullOrWhiteSpace(relativeSrc)) return null;
        if (WebView.CoreWebView2 is null) return null;

        var docDir = Path.GetDirectoryName(Path.GetFullPath(docPath));
        if (string.IsNullOrEmpty(docDir)) return null;

        var decoded = Uri.UnescapeDataString(relativeSrc.Replace('/', Path.DirectorySeparatorChar));
        var candidate = Path.GetFullPath(Path.IsPathRooted(decoded) ? decoded : Path.Combine(docDir, decoded));
        if (!File.Exists(candidate)) return null;

        var assetDir = Path.GetDirectoryName(candidate)!;
        if (!_mappedAssetDirs.TryGetValue(assetDir, out var host))
        {
            var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(assetDir.ToLowerInvariant())))[..12].ToLowerInvariant();
            host = $"dir-{hash}.markleaf-assets";
            _mappedAssetDirs[assetDir] = host;
            WebView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                host,
                assetDir,
                CoreWebView2HostResourceAccessKind.Allow);
        }

        var fileName = Uri.EscapeDataString(Path.GetFileName(candidate));
        return $"https://{host}/{fileName}";
    }

    private object? HandleWindowAction(JsonElement args)
    {
        var action = args.GetProperty("action").GetString();
        Dispatcher.Invoke(() =>
        {
            switch (action)
            {
                case "minimize":
                    WindowState = WindowState.Minimized;
                    break;
                case "maximize":
                    WindowState = WindowState == WindowState.Maximized
                        ? WindowState.Normal
                        : WindowState.Maximized;
                    break;
                case "close":
                    Close();
                    break;
            }
        });
        return null;
    }

    private object? HandleWindowDrag()
    {
        Dispatcher.BeginInvoke(() =>
        {
            if ((GetAsyncKeyState(VkLButton) & 0x8000) == 0) return;
            var hwnd = new WindowInteropHelper(this).Handle;
            if (hwnd == 0) return;
            ReleaseCapture();
            SendMessage(hwnd, WmNcLButtonDown, HtCaption, 0);
        });
        return null;
    }

    private object? HandleWindowResize(JsonElement args)
    {
        var edge = args.GetProperty("edge").GetString() ?? "";
        var hitCode = edge switch
        {
            "left" => HtLeft,
            "right" => HtRight,
            "top" => HtTop,
            "top-left" => HtTopLeft,
            "top-right" => HtTopRight,
            "bottom" => HtBottom,
            "bottom-left" => HtBottomLeft,
            "bottom-right" => HtBottomRight,
            _ => 0,
        };
        if (hitCode == 0) return null;

        Dispatcher.BeginInvoke(() =>
        {
            if (WindowState == WindowState.Maximized) return;
            if ((GetAsyncKeyState(VkLButton) & 0x8000) == 0) return;
            var hwnd = new WindowInteropHelper(this).Handle;
            if (hwnd == 0) return;

            nint lParam = 0;
            if (GetCursorPos(out var pt))
            {
                lParam = unchecked((nint)(((uint)(ushort)pt.Y << 16) | (ushort)pt.X));
            }
            ReleaseCapture();
            SendMessage(hwnd, WmNcLButtonDown, hitCode, lParam);
        });
        return null;
    }

    private object? HandleSnapWindow(JsonElement args)
    {
        var preset = args.GetProperty("preset").GetString() ?? "maximize";
        Dispatcher.Invoke(() => WindowSnapHelper.ApplyPreset(this, preset));
        return null;
    }

    private object? HandleSetTitleBarTheme(JsonElement args)
    {
        var isDark = args.TryGetProperty("isDark", out var d) && d.GetBoolean();
        var bgHex = args.TryGetProperty("bgHex", out var b) ? b.GetString() : null;
        Dispatcher.Invoke(() =>
        {
            var hwnd = new WindowInteropHelper(this).Handle;
            if (hwnd != 0)
            {
                var darkVal = isDark ? 1 : 0;
                DwmSetWindowAttribute(hwnd, DwmwaUseImmersiveDarkMode, ref darkVal, sizeof(int));
            }
            if (!string.IsNullOrWhiteSpace(bgHex))
            {
                try
                {
                    var color = (Color)ColorConverter.ConvertFromString(bgHex);
                    Background = new SolidColorBrush(color);
                }
                catch
                {
                    // ignore invalid color string
                }
            }
        });
        return null;
    }

    private object? HandleWatchFile(JsonElement args)
    {
        var path = args.GetProperty("path").GetString();
        if (!string.IsNullOrWhiteSpace(path)) _watcherService.Watch(path);
        return null;
    }

    private object? HandleUnwatchFile(JsonElement args)
    {
        var path = args.GetProperty("path").GetString();
        if (!string.IsNullOrWhiteSpace(path)) _watcherService.Unwatch(path);
        return null;
    }

    private static void OpenUrlInBrowser(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch
        {
            // ignore
        }
    }

    private void OnWindowClosing(object? sender, System.ComponentModel.CancelEventArgs e)
    {
        _watcherService.Dispose();
        _folderWatcherService.Dispose();
        _windowState.Save(this);
    }
}
