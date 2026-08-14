using MeRkdown.Web;
using Photino.NET;

namespace MeRkdown.Desktop;

public static class Program
{
    [STAThread]
    public static void Main(string[] args)
    {
        const string serverUrl = "http://127.0.0.1:5123";
        
        var app = ServerApp.BuildApp(args, [serverUrl]);
        
        // Start ASP.NET Core Backend
        using var cts = new CancellationTokenSource();
        var serverTask = app.StartAsync(cts.Token);

        // Give the web server a moment to bind the socket
        Thread.Sleep(300);

        // Launch Photino Native Desktop Window
        var window = new PhotinoWindow()
            .SetTitle("me-rkdown • Modern Markdown Workspace")
            .SetUseOsDefaultSize(false)
            .SetSize(1440, 900)
            .Center()
            .SetResizable(true)
            .Load(new Uri(serverUrl));

        window.WaitForClose();

        cts.Cancel();
        app.StopAsync().GetAwaiter().GetResult();
    }
}
