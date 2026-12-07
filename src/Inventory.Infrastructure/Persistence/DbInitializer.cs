using Inventory.Application.Common;
using Inventory.Domain.Entities;
using Inventory.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Inventory.Infrastructure.Persistence;

public class SeedOptions
{
    public const string SectionName = "Seed";

    public string? AdminEmail { get; set; }
    public string? AdminPassword { get; set; }

    /// <summary>Adds demo categories, warehouses, products and 30 days of history when the database is empty.</summary>
    public bool SampleData { get; set; }

    /// <summary>When set (and SampleData is on), also creates demo Manager and Staff accounts with this password.</summary>
    public string? DemoUserPassword { get; set; }
}

public static class DbInitializer
{
    public static async Task InitializeAsync(IServiceProvider services, IConfiguration configuration, CancellationToken ct = default)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(DbInitializer));
        var db = sp.GetRequiredService<AppDbContext>();

        if (configuration.GetValue("Database:MigrateOnStartup", false))
        {
            logger.LogInformation("Applying database migrations...");
            await db.Database.MigrateAsync(ct);
        }

        var roleManager = sp.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        foreach (var role in Roles.All)
        {
            if (!await roleManager.RoleExistsAsync(role))
                await roleManager.CreateAsync(new IdentityRole<Guid>(role));
        }

        var seed = configuration.GetSection(SeedOptions.SectionName).Get<SeedOptions>() ?? new SeedOptions();
        await SeedAdminAsync(sp.GetRequiredService<UserManager<AppUser>>(), seed, logger);

        if (seed.SampleData)
        {
            await DemoData.SeedUsersAsync(sp.GetRequiredService<UserManager<AppUser>>(), seed.DemoUserPassword, logger);
            if (!await db.Products.AnyAsync(ct))
            {
                logger.LogInformation("Seeding sample inventory data...");
                await DemoData.SeedInventoryAsync(db, sp.GetRequiredService<TimeProvider>(), ct);
            }
        }
    }

    private static async Task SeedAdminAsync(UserManager<AppUser> userManager, SeedOptions seed, ILogger logger)
    {
        if (string.IsNullOrWhiteSpace(seed.AdminEmail) || string.IsNullOrWhiteSpace(seed.AdminPassword))
        {
            if (!userManager.Users.Any())
                logger.LogWarning("No users exist and Seed:AdminEmail / Seed:AdminPassword are not set, so nobody can log in.");
            return;
        }

        if (await userManager.FindByEmailAsync(seed.AdminEmail) is not null)
            return;

        var admin = new AppUser { UserName = seed.AdminEmail, Email = seed.AdminEmail, FullName = "Administrator", EmailConfirmed = true };
        var result = await userManager.CreateAsync(admin, seed.AdminPassword);
        if (!result.Succeeded)
            throw new InvalidOperationException("Could not create the admin user: " + string.Join("; ", result.Errors.Select(e => e.Description)));
        await userManager.AddToRoleAsync(admin, Roles.Admin);
        logger.LogInformation("Created admin user {Email}", seed.AdminEmail);
    }
}
