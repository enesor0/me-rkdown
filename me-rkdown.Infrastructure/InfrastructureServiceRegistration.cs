using MeRkdown.Domain.Interfaces.Repositories;
using MeRkdown.Domain.Interfaces.Services;
using MeRkdown.Infrastructure.Database;
using MeRkdown.Infrastructure.Repositories;
using MeRkdown.Infrastructure.Services;
using Microsoft.Extensions.DependencyInjection;

namespace MeRkdown.Infrastructure;

public static class InfrastructureServiceRegistration
{
    public static IServiceCollection AddInfrastructureServices(this IServiceCollection services)
    {
        // Database
        services.AddSingleton<ISqliteConnectionFactory, SqliteConnectionFactory>();
        services.AddSingleton<SqliteDatabaseInitializer>();

        // Repositories
        services.AddScoped<INoteRepository, SqliteNoteRepository>();
        services.AddScoped<IFolderRepository, SqliteFolderRepository>();
        services.AddScoped<INoteSnapshotRepository, SqliteNoteSnapshotRepository>();

        // Services
        services.AddSingleton<IMarkdownProcessorService, MarkdigProcessorService>();
        services.AddScoped<IFileSystemService, DiskFileSystemService>();

        return services;
    }
}
