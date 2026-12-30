using System.IO;
using System.IO.Pipes;
using System.Text;
using System.Text.Json;
using System.Windows;
using MarkLeaf.Services;

namespace MarkLeaf;

public partial class App : Application
{
    private const string MutexName = "MarkLeaf.SingleInstance.Mutex.v1";
    private const string PipeName = "MarkLeaf.SingleInstance.Pipe.v1";

    private Mutex? _instanceMutex;
    private bool _ownsMutex;
    private CancellationTokenSource? _pipeCts;
    private MainWindow? _mainWindow;

    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        DispatcherUnhandledException += (_, args) =>
        {
            AppLogger.Error("DispatcherUnhandledException", args.Exception);
        };
        AppDomain.CurrentDomain.UnhandledException += (_, args) =>
        {
            AppLogger.Error("AppDomain.UnhandledException", args.ExceptionObject as Exception);
        };
        TaskScheduler.UnobservedTaskException += (_, args) =>
        {
            AppLogger.Error("TaskScheduler.UnobservedTaskException", args.Exception);
            args.SetObserved();
        };

        var fileArgs = e.Args
            .Where(a => !string.IsNullOrWhiteSpace(a) && File.Exists(a))
            .Select(Path.GetFullPath)
            .ToArray();

        _instanceMutex = new Mutex(true, MutexName, out var isFirstInstance);
        _ownsMutex = isFirstInstance;
        if (!isFirstInstance)
        {
            TryForwardArgsToPrimaryInstance(fileArgs);
            Shutdown(0);
            return;
        }

        _mainWindow = new MainWindow(fileArgs);
        MainWindow = _mainWindow;
        _mainWindow.Show();

        StartPipeServer();
    }

    private void StartPipeServer()
    {
        _pipeCts = new CancellationTokenSource();
        var token = _pipeCts.Token;

        Task.Run(async () =>
        {
            while (!token.IsCancellationRequested)
            {
                try
                {
                    await using var server = new NamedPipeServerStream(
                        PipeName,
                        PipeDirection.In,
                        1,
                        PipeTransmissionMode.Byte,
                        PipeOptions.Asynchronous);

                    await server.WaitForConnectionAsync(token);
                    using var reader = new StreamReader(server, Encoding.UTF8);
                    var json = await reader.ReadToEndAsync(token);
                    var paths = JsonSerializer.Deserialize<string[]>(json) ?? [];

                    Dispatcher.Invoke(() =>
                    {
                        if (_mainWindow is null) return;
                        if (_mainWindow.WindowState == WindowState.Minimized)
                        {
                            _mainWindow.WindowState = WindowState.Normal;
                        }
                        _mainWindow.Activate();
                        if (paths.Length > 0)
                        {
                            _mainWindow.OpenFilesFromHost(paths);
                        }
                    });
                }
                catch (OperationCanceledException)
                {
                    break;
                }
                catch
                {
                    await Task.Delay(150, token);
                }
            }
        }, token);
    }

    private static void TryForwardArgsToPrimaryInstance(string[] args)
    {
        try
        {
            using var client = new NamedPipeClientStream(".", PipeName, PipeDirection.Out);
            client.Connect(1200);
            var payload = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(args));
            client.Write(payload, 0, payload.Length);
            client.Flush();
        }
        catch
        {
            // If primary instance is busy closing, silently exit
        }
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _pipeCts?.Cancel();
        _pipeCts?.Dispose();
        if (_ownsMutex)
        {
            try
            {
                _instanceMutex?.ReleaseMutex();
            }
            catch (ApplicationException)
            {
                // ignore if thread lost ownership during shutdown
            }
        }
        _instanceMutex?.Dispose();
        base.OnExit(e);
    }
}
