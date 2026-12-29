using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using Microsoft.Win32;

namespace MarkLeaf;

internal sealed record WindowsIntegrationStatus(
    bool FileAssociation,
    bool ContextMenu,
    string ExePath);

/// <summary>
/// Manages per-user (HKCU) Windows Explorer context menu and OpenWith file association
/// for Markdown extensions without requiring administrator privileges.
/// </summary>
internal static class WindowsIntegration
{
    private const string ProgId = "MarkLeaf.Markdown";
    private const string ContextMenuKeyName = "MarkLeaf";
    private static readonly string[] Extensions = [".md", ".markdown", ".mdown", ".mkd"];

    [DllImport("shell32.dll")]
    private static extern void SHChangeNotify(uint wEventId, uint uFlags, nint dwItem1, nint dwItem2);

    private const uint ShcneAssocChanged = 0x08000000;
    private const uint ShcnfIdList = 0x0000;

    private static string ResolveExePath()
    {
        var current = Environment.ProcessPath;
        if (!string.IsNullOrWhiteSpace(current) && File.Exists(current))
        {
            return Path.GetFullPath(current);
        }
        return Path.GetFullPath(Process.GetCurrentProcess().MainModule?.FileName ?? "MarkLeaf.exe");
    }

    public static WindowsIntegrationStatus GetStatus()
    {
        var exePath = ResolveExePath();
        var hasFileAssoc = false;
        var hasContextMenu = false;

        try
        {
            using var progKey = Registry.CurrentUser.OpenSubKey($@"Software\Classes\{ProgId}");
            if (progKey is not null)
            {
                using var openWithKey = Registry.CurrentUser.OpenSubKey(@"Software\Classes\.md\OpenWithProgids");
                hasFileAssoc = openWithKey?.GetValue(ProgId) is not null;
            }
        }
        catch
        {
            // ignore read errors
        }

        try
        {
            using var ctxKey = Registry.CurrentUser.OpenSubKey(
                $@"Software\Classes\SystemFileAssociations\.md\shell\{ContextMenuKeyName}");
            hasContextMenu = ctxKey is not null;
        }
        catch
        {
            // ignore read errors
        }

        return new WindowsIntegrationStatus(hasFileAssoc, hasContextMenu, exePath);
    }

    public static void SetContextMenu(bool enabled)
    {
        var exePath = ResolveExePath();
        foreach (var ext in Extensions)
        {
            var basePath = $@"Software\Classes\SystemFileAssociations\{ext}\shell\{ContextMenuKeyName}";
            if (enabled)
            {
                using var key = Registry.CurrentUser.CreateSubKey(basePath);
                key.SetValue(null, "用 MarkLeaf 阅读");
                key.SetValue("Icon", $"\"{exePath}\",0");
                using var cmdKey = key.CreateSubKey("command");
                cmdKey.SetValue(null, $"\"{exePath}\" \"%1\"");
            }
            else
            {
                Registry.CurrentUser.DeleteSubKeyTree(basePath, throwOnMissingSubKey: false);
            }
        }

        NotifyShellChanged();
    }

    public static void SetFileAssociation(bool enabled)
    {
        var exePath = ResolveExePath();
        var progKeyPath = $@"Software\Classes\{ProgId}";

        if (enabled)
        {
            using var progKey = Registry.CurrentUser.CreateSubKey(progKeyPath);
            progKey.SetValue(null, "Markdown 文档");
            progKey.SetValue("FriendlyTypeName", "Markdown 文档");

            using var iconKey = progKey.CreateSubKey("DefaultIcon");
            iconKey.SetValue(null, $"\"{exePath}\",0");

            using var cmdKey = progKey.CreateSubKey(@"shell\open\command");
            cmdKey.SetValue(null, $"\"{exePath}\" \"%1\"");

            foreach (var ext in Extensions)
            {
                using var openWithKey = Registry.CurrentUser.CreateSubKey($@"Software\Classes\{ext}\OpenWithProgids");
                openWithKey.SetValue(ProgId, string.Empty, RegistryValueKind.String);
            }
        }
        else
        {
            Registry.CurrentUser.DeleteSubKeyTree(progKeyPath, throwOnMissingSubKey: false);
            foreach (var ext in Extensions)
            {
                using var openWithKey = Registry.CurrentUser.OpenSubKey($@"Software\Classes\{ext}\OpenWithProgids", writable: true);
                openWithKey?.DeleteValue(ProgId, throwOnMissingValue: false);
            }
        }

        NotifyShellChanged();
    }

    private static void NotifyShellChanged()
    {
        try
        {
            SHChangeNotify(ShcneAssocChanged, ShcnfIdList, 0, 0);
        }
        catch
        {
            // ignore
        }
    }
}
