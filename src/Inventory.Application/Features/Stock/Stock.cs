using FluentValidation;
using Inventory.Application.Common;
using Inventory.Domain.Common;
using Inventory.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Application.Features.Stock;

public record StockLevelDto(
    Guid Id, Guid ProductId, string Sku, string ProductName, string Unit,
    Guid WarehouseId, string WarehouseCode, string WarehouseName,
    decimal Quantity, decimal ReorderLevel, DateTimeOffset UpdatedAt);

public record StockMovementDto(
    Guid Id, DateTimeOffset OccurredAt, MovementType Type,
    Guid ProductId, string Sku, string ProductName,
    Guid WarehouseId, string WarehouseCode,
    decimal Quantity, decimal BalanceAfter,
    string? Reference, string? Note, string? PerformedBy);

/// <summary>Receive goods into, or issue goods out of, a warehouse.</summary>
public record StockChangeRequest(Guid ProductId, Guid WarehouseId, decimal Quantity, string? Reference, string? Note);

/// <summary>Set the quantity after a physical count. A reason (Note) is required.</summary>
public record StockAdjustRequest(Guid ProductId, Guid WarehouseId, decimal NewQuantity, string Note, string? Reference);

public record StockTransferRequest(Guid ProductId, Guid FromWarehouseId, Guid ToWarehouseId, decimal Quantity, string? Reference, string? Note);

public class StockLevelQuery : PageRequest
{
    public Guid? ProductId { get; set; }
    public Guid? WarehouseId { get; set; }
    public bool LowStockOnly { get; set; }
    public bool HideZero { get; set; }
}

public class MovementQuery : PageRequest
{
    public Guid? ProductId { get; set; }
    public Guid? WarehouseId { get; set; }
    public MovementType? Type { get; set; }
    public DateTimeOffset? From { get; set; }
    public DateTimeOffset? To { get; set; }
}

public class StockChangeValidator : AbstractValidator<StockChangeRequest>
{
    public StockChangeValidator()
    {
        RuleFor(x => x.ProductId).NotEmpty();
        RuleFor(x => x.WarehouseId).NotEmpty();
        RuleFor(x => x.Quantity).GreaterThan(0).PrecisionScale(18, 3, true);
        RuleFor(x => x.Reference).MaximumLength(100);
        RuleFor(x => x.Note).MaximumLength(500);
    }
}

public class StockAdjustValidator : AbstractValidator<StockAdjustRequest>
{
    public StockAdjustValidator()
    {
        RuleFor(x => x.ProductId).NotEmpty();
        RuleFor(x => x.WarehouseId).NotEmpty();
        RuleFor(x => x.NewQuantity).GreaterThanOrEqualTo(0).PrecisionScale(18, 3, true);
        RuleFor(x => x.Note).NotEmpty().WithMessage("A reason is required for adjustments.").MaximumLength(500);
        RuleFor(x => x.Reference).MaximumLength(100);
    }
}

public class StockTransferValidator : AbstractValidator<StockTransferRequest>
{
    public StockTransferValidator()
    {
        RuleFor(x => x.ProductId).NotEmpty();
        RuleFor(x => x.FromWarehouseId).NotEmpty();
        RuleFor(x => x.ToWarehouseId).NotEmpty().NotEqual(x => x.FromWarehouseId)
            .WithMessage("Source and destination warehouses must be different.");
        RuleFor(x => x.Quantity).GreaterThan(0).PrecisionScale(18, 3, true);
        RuleFor(x => x.Reference).MaximumLength(100);
        RuleFor(x => x.Note).MaximumLength(500);
    }
}

public class StockService(IAppDbContext db, IValidationService validation, ICurrentUser currentUser, TimeProvider clock)
{
    // ---------- Queries ----------

    public async Task<PagedResult<StockLevelDto>> GetLevelsAsync(StockLevelQuery query, CancellationToken ct)
    {
        var q = db.StockLevels.AsNoTracking();
        if (query.ProductId is { } productId) q = q.Where(l => l.ProductId == productId);
        if (query.WarehouseId is { } warehouseId) q = q.Where(l => l.WarehouseId == warehouseId);
        if (query.HideZero) q = q.Where(l => l.Quantity != 0);
        if (query.LowStockOnly) q = q.Where(l => l.Product!.ReorderLevel > 0 && l.Quantity <= l.Product.ReorderLevel);
        if (query.Term is { } term) q = q.Where(l => l.Product!.Name.Contains(term) || l.Product.Sku.Contains(term));

        q = query.SortBy?.ToLowerInvariant() switch
        {
            "quantity" => q.OrderByDir(l => l.Quantity, query.SortDesc),
            "warehouse" => q.OrderByDir(l => l.Warehouse!.Code, query.SortDesc),
            "sku" => q.OrderByDir(l => l.Product!.Sku, query.SortDesc),
            _ => q.OrderByDir(l => l.Product!.Name, query.SortDesc),
        };

        return await q.Select(l => new StockLevelDto(
                l.Id, l.ProductId, l.Product!.Sku, l.Product.Name, l.Product.Unit,
                l.WarehouseId, l.Warehouse!.Code, l.Warehouse.Name,
                l.Quantity, l.Product.ReorderLevel, l.UpdatedAt))
            .ToPagedAsync(query, ct);
    }

    public async Task<PagedResult<StockMovementDto>> GetMovementsAsync(MovementQuery query, CancellationToken ct)
    {
        var q = db.StockMovements.AsNoTracking();
        if (query.ProductId is { } productId) q = q.Where(m => m.ProductId == productId);
        if (query.WarehouseId is { } warehouseId) q = q.Where(m => m.WarehouseId == warehouseId);
        if (query.Type is { } type) q = q.Where(m => m.Type == type);
        if (query.From is { } from) q = q.Where(m => m.OccurredAt >= from);
        if (query.To is { } to) q = q.Where(m => m.OccurredAt <= to);
        if (query.Term is { } term)
            q = q.Where(m => m.Product!.Name.Contains(term) || m.Product.Sku.Contains(term) || (m.Reference != null && m.Reference.Contains(term)));

        return await ProjectMovements(q.OrderByDescending(m => m.OccurredAt).ThenByDescending(m => m.Id))
            .ToPagedAsync(query, ct);
    }

    internal static IQueryable<StockMovementDto> ProjectMovements(IQueryable<StockMovement> q) =>
        q.Select(m => new StockMovementDto(
            m.Id, m.OccurredAt, m.Type,
            m.ProductId, m.Product!.Sku, m.Product.Name,
            m.WarehouseId, m.Warehouse!.Code,
            m.Quantity, m.BalanceAfter, m.Reference, m.Note, m.PerformedBy));

    // ---------- Commands ----------

    public async Task<StockLevelDto> ReceiveAsync(StockChangeRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        await EnsureActiveAsync(request.ProductId, request.WarehouseId, ct);

        var level = await GetOrCreateLevelAsync(request.ProductId, request.WarehouseId, ct);
        level.Increase(request.Quantity);
        AddMovement(level, MovementType.Receipt, request.Quantity, request.Reference, request.Note);

        await SaveAsync(ct);
        return await GetLevelAsync(level.Id, ct);
    }

    public async Task<StockLevelDto> IssueAsync(StockChangeRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        await EnsureActiveAsync(request.ProductId, request.WarehouseId, ct);

        var level = await FindLevelAsync(request.ProductId, request.WarehouseId, ct)
            ?? throw new DomainException("There is no stock of this product in the selected warehouse.");
        level.Decrease(request.Quantity);
        AddMovement(level, MovementType.Issue, -request.Quantity, request.Reference, request.Note);

        await SaveAsync(ct);
        return await GetLevelAsync(level.Id, ct);
    }

    public async Task<StockLevelDto> AdjustAsync(StockAdjustRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        await EnsureActiveAsync(request.ProductId, request.WarehouseId, ct);

        var level = await GetOrCreateLevelAsync(request.ProductId, request.WarehouseId, ct);
        var delta = level.SetTo(request.NewQuantity);
        if (delta == 0)
            throw new DomainException("The new quantity is the same as the current quantity.");
        AddMovement(level, MovementType.Adjustment, delta, request.Reference, request.Note);

        await SaveAsync(ct);
        return await GetLevelAsync(level.Id, ct);
    }

    public async Task TransferAsync(StockTransferRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        await EnsureActiveAsync(request.ProductId, request.FromWarehouseId, ct);
        await EnsureActiveAsync(request.ProductId, request.ToWarehouseId, ct);

        var from = await FindLevelAsync(request.ProductId, request.FromWarehouseId, ct)
            ?? throw new DomainException("There is no stock of this product in the source warehouse.");
        var to = await GetOrCreateLevelAsync(request.ProductId, request.ToWarehouseId, ct);

        from.Decrease(request.Quantity);
        to.Increase(request.Quantity);
        AddMovement(from, MovementType.TransferOut, -request.Quantity, request.Reference, request.Note);
        AddMovement(to, MovementType.TransferIn, request.Quantity, request.Reference, request.Note);

        // One SaveChanges = one database transaction, so both sides succeed or neither does.
        await SaveAsync(ct);
    }

    // ---------- Helpers ----------

    private async Task<StockLevelDto> GetLevelAsync(Guid id, CancellationToken ct)
    {
        return await db.StockLevels.AsNoTracking().Where(l => l.Id == id)
            .Select(l => new StockLevelDto(
                l.Id, l.ProductId, l.Product!.Sku, l.Product.Name, l.Product.Unit,
                l.WarehouseId, l.Warehouse!.Code, l.Warehouse.Name,
                l.Quantity, l.Product.ReorderLevel, l.UpdatedAt))
            .FirstAsync(ct);
    }

    private Task<StockLevel?> FindLevelAsync(Guid productId, Guid warehouseId, CancellationToken ct) =>
        db.StockLevels.FirstOrDefaultAsync(l => l.ProductId == productId && l.WarehouseId == warehouseId, ct);

    private async Task<StockLevel> GetOrCreateLevelAsync(Guid productId, Guid warehouseId, CancellationToken ct)
    {
        var level = await FindLevelAsync(productId, warehouseId, ct);
        if (level is null)
        {
            level = new StockLevel { ProductId = productId, WarehouseId = warehouseId };
            db.StockLevels.Add(level);
        }
        return level;
    }

    private void AddMovement(StockLevel level, MovementType type, decimal signedQuantity, string? reference, string? note) =>
        db.StockMovements.Add(new StockMovement
        {
            ProductId = level.ProductId,
            WarehouseId = level.WarehouseId,
            Type = type,
            Quantity = signedQuantity,
            BalanceAfter = level.Quantity,
            Reference = string.IsNullOrWhiteSpace(reference) ? null : reference.Trim(),
            Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim(),
            OccurredAt = clock.GetUtcNow(),
            PerformedBy = currentUser.UserName,
        });

    private async Task EnsureActiveAsync(Guid productId, Guid warehouseId, CancellationToken ct)
    {
        var product = await db.Products.AsNoTracking().Where(p => p.Id == productId).Select(p => new { p.IsActive }).FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Product", productId);
        if (!product.IsActive) throw new DomainException("This product is inactive.");

        var warehouse = await db.Warehouses.AsNoTracking().Where(w => w.Id == warehouseId).Select(w => new { w.IsActive }).FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Warehouse", warehouseId);
        if (!warehouse.IsActive) throw new DomainException("This warehouse is inactive.");
    }

    private async Task SaveAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException) // includes DbUpdateConcurrencyException and unique-index races
        {
            throw new ConflictException("Stock was changed by another user at the same time. Please refresh and try again.");
        }
    }
}
