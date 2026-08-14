using MeRkdown.Application.Interfaces;
using MeRkdown.Application.Services;
using Microsoft.Extensions.DependencyInjection;

namespace MeRkdown.Application;

public static class ApplicationServiceRegistration
{
    public static IServiceCollection AddApplicationServices(this IServiceCollection services)
    {
        services.AddScoped<INoteService, NoteService>();
        services.AddScoped<IFolderService, FolderService>();
        services.AddScoped<IVaultService, VaultService>();

        return services;
    }
}
