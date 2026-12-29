using System.IO;
using System.Text;

namespace MarkLeaf.Services;

internal static class AppLogger
{
    private const long MaxLogBytes = 1024 * 1024; // 1 MB
    private static readonly object Sync = new();

    public static string LogsDir =>
        Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "MarkLeaf",
            "logs");

    public static string LogFilePath => Path.Combine(LogsDir, "app.log");

    public static void Info(string message, string? customDir = null)
    {
        Write("INFO", message, null, customDir);
    }

    public static void Error(string context, Exception? ex = null, string? customDir = null)
    {
        Write("ERROR", context, ex, customDir);
    }

    private static void Write(string level, string message, Exception? ex, string? customDir)
    {
        try
        {
            var dir = string.IsNullOrWhiteSpace(customDir) ? LogsDir : customDir;
            var filePath = Path.Combine(dir, "app.log");
            var prevPath = Path.Combine(dir, "app.prev.log");

            lock (Sync)
            {
                Directory.CreateDirectory(dir);
                if (File.Exists(filePath) && new FileInfo(filePath).Length > MaxLogBytes)
                {
                    File.Move(filePath, prevPath, overwrite: true);
                }

                var sb = new StringBuilder();
                sb.Append('[').Append(DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff")).Append("] ");
                sb.Append('[').Append(level).Append("] ");
                sb.AppendLine(message);
                if (ex is not null)
                {
                    sb.AppendLine(ex.ToString());
                }

                File.AppendAllText(filePath, sb.ToString(), new UTF8Encoding(false));
            }
        }
        catch
        {
            // Never throw from diagnostic logger
        }
    }
}
