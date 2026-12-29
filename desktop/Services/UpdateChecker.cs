using System.Net.Http;
using System.Reflection;
using System.Text.Json;

namespace MarkLeaf.Services;

internal sealed record UpdateCheckResult(
    bool hasUpdate,
    string currentVersion,
    string latestVersion,
    string url);

internal static class UpdateChecker
{
    private const string LatestReleaseApi = "https://api.github.com/repos/XTU-Mathman/MarkLeaf/releases/latest";
    private const string ReleasesPage = "https://github.com/XTU-Mathman/MarkLeaf/releases";

    private static readonly HttpClient Http = new()
    {
        Timeout = TimeSpan.FromSeconds(5),
    };

    public static string GetCurrentVersion()
    {
        var v = Assembly.GetExecutingAssembly().GetName().Version;
        return v is null ? "0.3.0" : $"{v.Major}.{v.Minor}.{Math.Max(0, v.Build)}";
    }

    public static async Task<UpdateCheckResult> CheckAsync()
    {
        var current = GetCurrentVersion();
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, LatestReleaseApi);
            req.Headers.UserAgent.ParseAdd($"MarkLeaf/{current}");
            req.Headers.Accept.ParseAdd("application/vnd.github+json");

            using var resp = await Http.SendAsync(req);
            if (!resp.IsSuccessStatusCode)
            {
                return new UpdateCheckResult(false, current, current, ReleasesPage);
            }

            await using var stream = await resp.Content.ReadAsStreamAsync();
            using var doc = await JsonDocument.ParseAsync(stream);
            var root = doc.RootElement;
            var tag = root.TryGetProperty("tag_name", out var t) ? (t.GetString() ?? current) : current;
            var htmlUrl = root.TryGetProperty("html_url", out var u) ? (u.GetString() ?? ReleasesPage) : ReleasesPage;
            var latestClean = tag.TrimStart('v', 'V');

            var hasUpdate = CompareSemver(current, latestClean) < 0;
            return new UpdateCheckResult(hasUpdate, current, latestClean, htmlUrl);
        }
        catch
        {
            // Quietly swallow network/rate-limit/TLS errors — never disturb reading
            return new UpdateCheckResult(false, current, current, ReleasesPage);
        }
    }

    internal static int CompareSemver(string a, string b)
    {
        static int[] Parse(string s) => s
            .TrimStart('v', 'V')
            .Split('-')[0]
            .Split('.')
            .Select(p => int.TryParse(p, out var n) ? n : 0)
            .ToArray();

        var pa = Parse(a);
        var pb = Parse(b);
        var len = Math.Max(pa.Length, pb.Length);
        for (var i = 0; i < len; i++)
        {
            var va = i < pa.Length ? pa[i] : 0;
            var vb = i < pb.Length ? pb[i] : 0;
            if (va != vb) return va < vb ? -1 : 1;
        }
        return 0;
    }
}
