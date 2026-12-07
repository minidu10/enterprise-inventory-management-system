using Inventory.Application.Common;
using Inventory.Application.Features.Stock;
using Inventory.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Application.Features.Dashboard;

public record LowStockItemDto(Guid ProductId, string Sku, string Name, string Unit, decimal Quantity, decimal ReorderLevel);

public record CategoryValueDto(string Category, decimal Units, decimal Value);

public record WarehouseStockDto(Guid WarehouseId, string Code, string Name, decimal Units, decimal Value);

/// <summary>Units received and issued on one day (UTC). Transfers and adjustments are excluded.</summary>
public record DailyActivityDto(DateOnly Date, decimal Received, decimal Issued);

public record DashboardDto(
    int ActiveProducts,
    int Warehouses,
    int Suppliers,
    decimal TotalUnits,
    decimal InventoryValue,
    int LowStockCount,
    IReadOnlyList<LowStockItemDto> LowStock,
    IReadOnlyList<StockMovementDto> RecentMovements,
    IReadOnlyList<CategoryValueDto> ValueByCategory,
    IReadOnlyList<WarehouseStockDto> StockByWarehouse,
    IReadOnlyList<DailyActivityDto> Activity);

public class DashboardService(IAppDbContext db, TimeProvider clock)
{
    public const int ActivityDays = 14;

    public async Task<DashboardDto> GetAsync(CancellationToken ct)
    {
        var lowStockQuery = db.Products.AsNoTracking()
            .Where(p => p.IsActive && p.ReorderLevel > 0)
            .Select(p => new { p.Id, p.Sku, p.Name, p.Unit, p.ReorderLevel, Quantity = p.StockLevels.Sum(l => (decimal?)l.Quantity) ?? 0 })
            .Where(x => x.Quantity <= x.ReorderLevel);

        var valueByCategory = await db.StockLevels.AsNoTracking()
            .GroupBy(l => l.Product!.Category!.Name)
            .Select(g => new CategoryValueDto(g.Key, g.Sum(l => l.Quantity), g.Sum(l => l.Quantity * l.Product!.CostPrice)))
            .ToListAsync(ct);

        var stockByWarehouse = await db.Warehouses.AsNoTracking()
            .Where(w => w.IsActive)
            .OrderBy(w => w.Code)
            .Select(w => new WarehouseStockDto(
                w.Id, w.Code, w.Name,
                db.StockLevels.Where(l => l.WarehouseId == w.Id).Sum(l => (decimal?)l.Quantity) ?? 0,
                db.StockLevels.Where(l => l.WarehouseId == w.Id).Sum(l => (decimal?)(l.Quantity * l.Product!.CostPrice)) ?? 0))
            .ToListAsync(ct);

        return new DashboardDto(
            ActiveProducts: await db.Products.CountAsync(p => p.IsActive, ct),
            Warehouses: await db.Warehouses.CountAsync(w => w.IsActive, ct),
            Suppliers: await db.Suppliers.CountAsync(s => s.IsActive, ct),
            TotalUnits: await db.StockLevels.SumAsync(l => (decimal?)l.Quantity, ct) ?? 0,
            InventoryValue: await db.StockLevels.SumAsync(l => (decimal?)(l.Quantity * l.Product!.CostPrice), ct) ?? 0,
            LowStockCount: await lowStockQuery.CountAsync(ct),
            LowStock: await lowStockQuery.OrderBy(x => x.Quantity).Take(10)
                .Select(x => new LowStockItemDto(x.Id, x.Sku, x.Name, x.Unit, x.Quantity, x.ReorderLevel))
                .ToListAsync(ct),
            RecentMovements: await StockService.ProjectMovements(
                    db.StockMovements.AsNoTracking().OrderByDescending(m => m.OccurredAt).ThenByDescending(m => m.Id).Take(8))
                .ToListAsync(ct),
            ValueByCategory: valueByCategory.OrderByDescending(c => c.Value).ToList(),
            StockByWarehouse: stockByWarehouse,
            Activity: await GetActivityAsync(ct));
    }

    private async Task<IReadOnlyList<DailyActivityDto>> GetActivityAsync(CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var firstDay = today.AddDays(-(ActivityDays - 1));
        var from = new DateTimeOffset(firstDay.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);

        // Aggregated in SQL: one row per day and movement type.
        var rows = await db.StockMovements.AsNoTracking()
            .Where(m => m.OccurredAt >= from && (m.Type == MovementType.Receipt || m.Type == MovementType.Issue))
            .GroupBy(m => new { m.OccurredAt.Year, m.OccurredAt.Month, m.OccurredAt.Day, m.Type })
            .Select(g => new { g.Key.Year, g.Key.Month, g.Key.Day, g.Key.Type, Quantity = g.Sum(m => m.Quantity) })
            .ToListAsync(ct);

        // Fill every day (including days with no activity) so the chart has a continuous axis.
        return Enumerable.Range(0, ActivityDays)
            .Select(i => firstDay.AddDays(i))
            .Select(day =>
            {
                var forDay = rows.Where(r => r.Year == day.Year && r.Month == day.Month && r.Day == day.Day).ToList();
                return new DailyActivityDto(
                    day,
                    forDay.Where(r => r.Type == MovementType.Receipt).Sum(r => r.Quantity),
                    -forDay.Where(r => r.Type == MovementType.Issue).Sum(r => r.Quantity));
            })
            .ToList();
    }
}
