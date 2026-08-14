using MeRkdown.Application;
using MeRkdown.Infrastructure;
using MeRkdown.Infrastructure.Database;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;

namespace MeRkdown.Web;

public static class ServerApp
{
    public static WebApplication BuildApp(string[] args, string[]? urls = null, string? webRootPath = null)
    {
        var resolvedWebRoot = webRootPath ?? FindWebRoot();

        var builder = WebApplication.CreateBuilder(new WebApplicationOptions
        {
            Args = args,
            WebRootPath = resolvedWebRoot,
            ContentRootPath = Path.GetDirectoryName(resolvedWebRoot) ?? Directory.GetCurrentDirectory()
        });

        if (urls != null && urls.Length > 0)
        {
            builder.WebHost.UseUrls(urls);
        }

        // Add services to the container & ensure MeRkdown.Web controllers are discovered
        builder.Services.AddControllers()
            .AddApplicationPart(typeof(ServerApp).Assembly);

        // Onion Architecture DI Registrations
        builder.Services.AddApplicationServices();
        builder.Services.AddInfrastructureServices();

        // CORS
        builder.Services.AddCors(options =>
        {
            options.AddPolicy("AllowAll", policy =>
            {
                policy.AllowAnyOrigin()
                      .AllowAnyMethod()
                      .AllowAnyHeader();
            });
        });

        var app = builder.Build();

        // Auto-initialize SQLite Database Schema & Seed Data
        using (var scope = app.Services.CreateScope())
        {
            var dbInitializer = scope.ServiceProvider.GetRequiredService<SqliteDatabaseInitializer>();
            dbInitializer.InitializeAsync().GetAwaiter().GetResult();
        }

        app.UseCors("AllowAll");

        // Ensure static files are served from resolved wwwroot
        if (Directory.Exists(resolvedWebRoot))
        {
            var fileProvider = new PhysicalFileProvider(resolvedWebRoot);
            app.UseDefaultFiles(new DefaultFilesOptions
            {
                FileProvider = fileProvider
            });
            app.UseStaticFiles(new StaticFileOptions
            {
                FileProvider = fileProvider
            });
        }
        else
        {
            app.UseDefaultFiles();
            app.UseStaticFiles();
        }

        app.UseRouting();
        app.MapControllers();
        app.MapFallbackToFile("index.html", new StaticFileOptions
        {
            FileProvider = Directory.Exists(resolvedWebRoot) ? new PhysicalFileProvider(resolvedWebRoot) : null
        });

        return app;
    }

    public static async Task RunAsync(string[] args, string[]? urls = null)
    {
        var app = BuildApp(args, urls);
        await app.RunAsync();
    }

    public static string FindWebRoot()
    {
        // 1. AppContext Base directory / wwwroot
        var baseDirRoot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        if (Directory.Exists(baseDirRoot)) return baseDirRoot;

        // 2. Direct wwwroot in current directory
        var local = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
        if (Directory.Exists(local)) return local;

        // 3. Search upwards in project directory tree
        var current = new DirectoryInfo(AppContext.BaseDirectory);
        while (current != null)
        {
            var candidate = Path.Combine(current.FullName, "me-rkdown.Web", "wwwroot");
            if (Directory.Exists(candidate)) return candidate;

            candidate = Path.Combine(current.FullName, "MeRkdown.Web", "wwwroot");
            if (Directory.Exists(candidate)) return candidate;

            candidate = Path.Combine(current.FullName, "wwwroot");
            if (Directory.Exists(candidate)) return candidate;

            current = current.Parent;
        }

        return baseDirRoot;
    }
}
