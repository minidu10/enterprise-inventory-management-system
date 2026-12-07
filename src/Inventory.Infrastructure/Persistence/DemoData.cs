using Inventory.Application.Common;
using Inventory.Domain.Entities;
using Inventory.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;

namespace Inventory.Infrastructure.Persistence;

/// <summary>
/// Realistic demo data: products in three warehouses with 30 days of receipts, issues,
/// transfers and stock counts, so the dashboard and history look like a real business.
/// Only used when Seed:SampleData is true and the database has no products.
/// </summary>
internal static class DemoData
{
    public const string ManagerEmail = "manager@inventory.local";
    public const string StaffEmail = "staff@inventory.local";
    private const int HistoryDays = 30;

    public static async Task SeedUsersAsync(UserManager<AppUser> userManager, string? password, ILogger logger)
    {
        if (string.IsNullOrWhiteSpace(password)) return;

        foreach (var (email, name, role) in new[]
                 {
                     (ManagerEmail, "Morgan Lee", Roles.Manager),
                     (StaffEmail, "Sam Taylor", Roles.Staff),
                 })
        {
            if (await userManager.FindByEmailAsync(email) is not null) continue;
            var user = new AppUser { UserName = email, Email = email, FullName = name, EmailConfirmed = true };
            var result = await userManager.CreateAsync(user, password);
            if (!result.Succeeded)
                throw new InvalidOperationException($"Could not create demo user {email}: " + string.Join("; ", result.Errors.Select(e => e.Description)));
            await userManager.AddToRoleAsync(user, role);
            logger.LogInformation("Created demo {Role} user {Email}", role, email);
        }
    }

    private sealed record ProductSpec(
        string Sku, string Name, string Category, string Supplier, string Unit,
        decimal Cost, decimal Sale, decimal Reorder, decimal DailyDemand, bool EndsLow = false);

    public static async Task SeedInventoryAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var rng = new Random(2026); // fixed seed = same demo every time

        var categories = new[]
        {
            new Category { Name = "Electronics", Description = "Computers, peripherals and accessories" },
            new Category { Name = "Networking", Description = "Routers, switches and cabling" },
            new Category { Name = "Office Supplies", Description = "Paper, pens and stationery" },
            new Category { Name = "Furniture", Description = "Desks, chairs and storage" },
            new Category { Name = "Cleaning", Description = "Janitorial and hygiene products" },
        }.ToDictionary(c => c.Name);

        var suppliers = new[]
        {
            new Supplier { Name = "Northwind Electronics", ContactName = "Alex Morgan", Email = "orders@northwind.example", Phone = "+1 555 0101", Address = "12 Harbor Road" },
            new Supplier { Name = "Contoso Office Supply", ContactName = "Jamie Chen", Email = "sales@contoso.example", Phone = "+1 555 0102", Address = "48 Market Street" },
            new Supplier { Name = "Fabrikam Furniture", ContactName = "Riley Brooks", Email = "trade@fabrikam.example", Phone = "+1 555 0103" },
            new Supplier { Name = "CleanCo Distribution", ContactName = "Taylor Reed", Email = "hello@cleanco.example", Phone = "+1 555 0104" },
        }.ToDictionary(s => s.Name);

        var warehouses = new[]
        {
            new Warehouse { Code = "MAIN", Name = "Central Warehouse", Location = "Head office, Building A" },
            new Warehouse { Code = "EAST", Name = "East Distribution Center", Location = "East industrial zone" },
            new Warehouse { Code = "NORTH", Name = "North Depot", Location = "North city" },
        };

        var specs = new ProductSpec[]
        {
            new("ELEC-001", "Wireless Mouse", "Electronics", "Northwind Electronics", "pcs", 8.50m, 15.99m, 40, 6),
            new("ELEC-002", "USB-C Charger 65W", "Electronics", "Northwind Electronics", "pcs", 14.00m, 29.99m, 30, 4, EndsLow: true),
            new("ELEC-003", "27\" 4K Monitor", "Electronics", "Northwind Electronics", "pcs", 189.00m, 329.00m, 8, 1),
            new("ELEC-004", "Mechanical Keyboard", "Electronics", "Northwind Electronics", "pcs", 42.00m, 79.00m, 15, 2),
            new("ELEC-005", "Laptop Stand", "Electronics", "Northwind Electronics", "pcs", 18.00m, 34.50m, 12, 2),
            new("ELEC-006", "HD Webcam", "Electronics", "Northwind Electronics", "pcs", 27.00m, 54.00m, 10, 1.5m, EndsLow: true),
            new("NET-001", "Wi-Fi 6 Router", "Networking", "Northwind Electronics", "pcs", 95.00m, 159.00m, 6, 0.8m),
            new("NET-002", "24-Port Gigabit Switch", "Networking", "Northwind Electronics", "pcs", 140.00m, 239.00m, 4, 0.4m),
            new("NET-003", "Cat6 Cable 3m", "Networking", "Northwind Electronics", "pcs", 2.10m, 6.50m, 100, 14),
            new("OFF-001", "A4 Copy Paper (500 sheets)", "Office Supplies", "Contoso Office Supply", "ream", 3.20m, 5.50m, 120, 22),
            new("OFF-002", "Blue Ballpoint Pens (box of 50)", "Office Supplies", "Contoso Office Supply", "box", 6.40m, 12.00m, 20, 3, EndsLow: true),
            new("OFF-003", "Sticky Notes 76×76", "Office Supplies", "Contoso Office Supply", "pack", 1.10m, 2.75m, 60, 9),
            new("OFF-004", "Lever Arch File", "Office Supplies", "Contoso Office Supply", "pcs", 1.80m, 3.90m, 50, 6),
            new("FUR-001", "Ergonomic Office Chair", "Furniture", "Fabrikam Furniture", "pcs", 115.00m, 229.00m, 5, 0.6m),
            new("FUR-002", "Height-Adjustable Desk", "Furniture", "Fabrikam Furniture", "pcs", 260.00m, 449.00m, 3, 0.3m),
            new("FUR-003", "Steel Filing Cabinet", "Furniture", "Fabrikam Furniture", "pcs", 88.00m, 159.00m, 4, 0.3m),
            new("CLN-001", "Hand Sanitizer 500ml", "Cleaning", "CleanCo Distribution", "bottle", 2.40m, 4.99m, 60, 10),
            new("CLN-002", "Multi-Surface Cleaner 5L", "Cleaning", "CleanCo Distribution", "can", 7.80m, 14.50m, 15, 2, EndsLow: true),
            new("CLN-003", "Paper Towels (6 rolls)", "Cleaning", "CleanCo Distribution", "pack", 4.60m, 8.90m, 40, 7),
        };

        var products = specs.ToDictionary(s => s.Sku, s => new Product
        {
            Sku = s.Sku, Name = s.Name, Category = categories[s.Category], Supplier = suppliers[s.Supplier],
            Unit = s.Unit, CostPrice = s.Cost, SalePrice = s.Sale, ReorderLevel = s.Reorder,
        });

        db.AddRange(categories.Values);
        db.AddRange(suppliers.Values);
        db.AddRange(warehouses);
        db.AddRange(products.Values);

        // Share of each product's demand handled by each warehouse.
        var share = new Dictionary<string, decimal> { ["MAIN"] = 0.55m, ["EAST"] = 0.30m, ["NORTH"] = 0.15m };

        var now = clock.GetUtcNow();
        var start = now.Date.AddDays(-HistoryDays);
        var levels = new Dictionary<(string Sku, string Code), StockLevel>();
        int po = 1000, so = 2000, tr = 3000, cnt = 100;

        DateTimeOffset At(int day, int hour, int minute)
        {
            var t = new DateTimeOffset(start.AddDays(day).AddHours(hour).AddMinutes(minute), TimeSpan.Zero);
            return t < now ? t : now.AddMinutes(-(HistoryDays - day) - 1);
        }

        void Record(StockLevel level, MovementType type, decimal signedQty, DateTimeOffset when, string reference, string by, string? note = null) =>
            db.StockMovements.Add(new StockMovement
            {
                Product = level.Product, Warehouse = level.Warehouse, Type = type,
                Quantity = signedQty, BalanceAfter = level.Quantity,
                Reference = reference, Note = note, OccurredAt = when, PerformedBy = by,
            });

        decimal Whole(decimal value) => Math.Max(1, Math.Round(value, MidpointRounding.AwayFromZero));

        // Day 0: opening stock.
        foreach (var spec in specs)
        {
            foreach (var wh in warehouses)
            {
                // Bulky furniture is only kept at MAIN and EAST.
                if (spec.Category == "Furniture" && wh.Code == "NORTH") continue;
                var level = new StockLevel { Product = products[spec.Sku], Warehouse = wh };
                db.StockLevels.Add(level);
                levels[(spec.Sku, wh.Code)] = level;

                var opening = Whole(spec.DailyDemand * share[wh.Code] * 18 + spec.Reorder * share[wh.Code] * 1.5m);
                level.Increase(opening);
                Record(level, MovementType.Receipt, opening, At(0, 8, rng.Next(0, 59)), $"PO-{po++}", DemoData.ManagerEmail, "Opening stock");
            }
        }

        // Days 1..30: daily sales/issues, restocks when low, weekly transfers, occasional stock counts.
        for (var day = 1; day <= HistoryDays; day++)
        {
            var weekend = start.AddDays(day).DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday;

            foreach (var spec in specs)
            {
                foreach (var ((sku, code), level) in levels.Where(l => l.Key.Sku == spec.Sku))
                {
                    var expected = spec.DailyDemand * share[code] * (weekend ? 0.3m : 1m);
                    var qty = Math.Round(expected * (decimal)(0.4 + rng.NextDouble() * 1.2));
                    if (qty >= 1 && qty <= level.Quantity)
                    {
                        level.Decrease(qty);
                        Record(level, MovementType.Issue, -qty, At(day, rng.Next(9, 17), rng.Next(0, 59)), $"SO-{so++}", DemoData.StaffEmail);
                    }

                    // Restock when at or below this warehouse's share of the reorder level.
                    // "EndsLow" products are not restocked in the last week, so the dashboard shows alerts.
                    var threshold = spec.Reorder * share[code];
                    var holdRestock = spec.EndsLow && day > HistoryDays - 14;
                    if (!weekend && level.Quantity <= threshold && !holdRestock && rng.NextDouble() < 0.7)
                    {
                        var restock = Whole(spec.DailyDemand * share[code] * 12 + threshold);
                        level.Increase(restock);
                        Record(level, MovementType.Receipt, restock, At(day, rng.Next(7, 10), rng.Next(0, 59)), $"PO-{po++}", DemoData.ManagerEmail);
                    }
                }
            }

            // Every Monday: rebalance a few fast movers from MAIN to the branches.
            if (start.AddDays(day).DayOfWeek == DayOfWeek.Monday)
            {
                foreach (var sku in new[] { "ELEC-001", "OFF-001", "NET-003", "CLN-001" })
                {
                    var from = levels[(sku, "MAIN")];
                    var to = levels[(sku, rng.Next(2) == 0 ? "EAST" : "NORTH")];
                    var qty = Whole(from.Quantity * 0.15m);
                    if (qty >= from.Quantity) continue;
                    var when = At(day, 11, rng.Next(0, 59));
                    var reference = $"TR-{tr++}";
                    from.Decrease(qty);
                    to.Increase(qty);
                    Record(from, MovementType.TransferOut, -qty, when, reference, DemoData.ManagerEmail, $"Rebalance to {to.Warehouse!.Code}");
                    Record(to, MovementType.TransferIn, qty, when, reference, DemoData.ManagerEmail, $"Rebalance from {from.Warehouse!.Code}");
                }
            }

            // Twice a month: a cycle count finds a small difference.
            if (day is 10 or 24)
            {
                var level = levels.Values.ElementAt(rng.Next(levels.Count));
                var counted = Math.Max(0, level.Quantity - rng.Next(1, 4));
                var delta = level.SetTo(counted);
                if (delta != 0)
                    Record(level, MovementType.Adjustment, delta, At(day, 17, 30), $"CNT-{cnt++}", DemoData.ManagerEmail, "Cycle count: damaged / missing items");
            }
        }

        // A large customer order yesterday leaves the "EndsLow" products under their reorder level,
        // so the dashboard has real low-stock alerts to show.
        foreach (var spec in specs.Where(s => s.EndsLow))
        {
            var productLevels = levels.Where(l => l.Key.Sku == spec.Sku).Select(l => l.Value).OrderByDescending(l => l.Quantity).ToList();
            var target = Math.Floor(spec.Reorder * (decimal)(0.25 + rng.NextDouble() * 0.6)); // 25–85% of reorder level
            var excess = productLevels.Sum(l => l.Quantity) - target;
            foreach (var level in productLevels)
            {
                if (excess <= 0) break;
                var qty = Math.Min(excess, level.Quantity);
                if (qty < 1) continue;
                level.Decrease(qty);
                excess -= qty;
                Record(level, MovementType.Issue, -qty, At(HistoryDays - 1, 15, rng.Next(0, 59)), $"SO-{so++}", DemoData.StaffEmail, "Bulk customer order");
            }
        }

        await db.SaveChangesAsync(ct);
    }
}
