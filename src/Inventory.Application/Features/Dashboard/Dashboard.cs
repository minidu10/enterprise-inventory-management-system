using Inventory.Application.Common;
using Inventory.Application.Features.Stock;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Application.Features.Dashboard;

public record LowStockItemDto(Guid ProductId, string Sku, string Name, string Unit, decimal Quantity, decimal ReorderLevel);

public record DashboardDto(
    int ActiveProducts,
    int Warehouses,
    int Suppliers,
    decimal TotalUnits,
    decimal InventoryValue,
    int LowStockCount,
    IReadOnlyList<LowStockItemDto> LowStock,
    IReadOnlyList<StockMovementDto> RecentMovements);

public class DashboardService(IAppDbContext db)
{
    public async Task<DashboardDto> GetAsync(CancellationToken ct)
    {
        var lowStockQuery = db.Products.AsNoTracking()
            .Where(p => p.IsActive && p.ReorderLevel > 0)
            .Select(p => new { p.Id, p.Sku, p.Name, p.Unit, p.ReorderLevel, Quantity = p.StockLevels.Sum(l => (decimal?)l.Quantity) ?? 0 })
            .Where(x => x.Quantity <= x.ReorderLevel);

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
                    db.StockMovements.AsNoTracking().OrderByDescending(m => m.OccurredAt).ThenByDescending(m => m.Id).Take(10))
                .ToListAsync(ct));
    }
}
