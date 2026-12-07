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

    /// <summary>Adds demo categories, warehouses and products when the database is empty.</summary>
    public bool SampleData { get; set; }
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

        if (seed.SampleData && !await db.Products.AnyAsync(ct))
        {
            logger.LogInformation("Seeding sample inventory data...");
            await SeedSampleDataAsync(db, ct);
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

    private static async Task SeedSampleDataAsync(AppDbContext db, CancellationToken ct)
    {
        var electronics = new Category { Name = "Electronics", Description = "Devices and accessories" };
        var office = new Category { Name = "Office Supplies", Description = "Paper, pens and stationery" };
        var furniture = new Category { Name = "Furniture" };

        var supplier = new Supplier { Name = "Acme Distribution", ContactName = "Sales Desk", Email = "sales@acme.example", Phone = "+1 555 0100" };

        var main = new Warehouse { Code = "MAIN", Name = "Main Warehouse", Location = "Head office" };
        var east = new Warehouse { Code = "EAST", Name = "East Branch", Location = "East city" };

        Product P(string sku, string name, Category c, string unit, decimal cost, decimal sale, decimal reorder) =>
            new() { Sku = sku, Name = name, Category = c, Supplier = supplier, Unit = unit, CostPrice = cost, SalePrice = sale, ReorderLevel = reorder };

        var products = new[]
        {
            P("ELEC-001", "Wireless Mouse", electronics, "pcs", 8.50m, 15.99m, 20),
            P("ELEC-002", "USB-C Charger 65W", electronics, "pcs", 14.00m, 29.99m, 10),
            P("ELEC-003", "27\" Monitor", electronics, "pcs", 120.00m, 219.00m, 5),
            P("OFF-001", "A4 Copy Paper (500 sheets)", office, "ream", 3.20m, 5.50m, 50),
            P("OFF-002", "Blue Ballpoint Pen", office, "box", 2.10m, 4.00m, 15),
            P("FUR-001", "Office Chair", furniture, "pcs", 65.00m, 129.00m, 3),
        };

        db.AddRange(electronics, office, furniture, supplier, main, east);
        db.Products.AddRange(products);

        var opening = new (Product Product, Warehouse Warehouse, decimal Qty)[]
        {
            (products[0], main, 120), (products[0], east, 15),
            (products[1], main, 8),
            (products[2], main, 12), (products[2], east, 4),
            (products[3], main, 300), (products[3], east, 40),
            (products[4], main, 10),
            (products[5], east, 6),
        };

        var now = DateTimeOffset.UtcNow;
        foreach (var (product, warehouse, qty) in opening)
        {
            var level = new StockLevel { Product = product, Warehouse = warehouse };
            level.Increase(qty);
            db.StockLevels.Add(level);
            db.StockMovements.Add(new StockMovement
            {
                Product = product, Warehouse = warehouse, Type = MovementType.Receipt,
                Quantity = qty, BalanceAfter = qty, Reference = "OPENING", Note = "Opening balance",
                OccurredAt = now, PerformedBy = "system",
            });
        }

        await db.SaveChangesAsync(ct);
    }
}
