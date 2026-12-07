using FluentValidation;
using Inventory.Application.Common;
using Inventory.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Application.Features.Warehouses;

public record WarehouseDto(Guid Id, string Code, string Name, string? Location, bool IsActive, decimal TotalQuantity);

public record SaveWarehouseRequest(string Code, string Name, string? Location, bool IsActive = true);

public class SaveWarehouseValidator : AbstractValidator<SaveWarehouseRequest>
{
    public SaveWarehouseValidator()
    {
        RuleFor(x => x.Code).NotEmpty().MaximumLength(20).Matches("^[A-Za-z0-9-_]+$")
            .WithMessage("Code may only contain letters, numbers, '-' and '_'.");
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Location).MaximumLength(300);
    }
}

public class WarehouseService(IAppDbContext db, IValidationService validation)
{
    public async Task<IReadOnlyList<WarehouseDto>> GetAllAsync(CancellationToken ct) =>
        await Project(db.Warehouses.AsNoTracking().OrderBy(w => w.Code)).ToListAsync(ct);

    public async Task<WarehouseDto> GetAsync(Guid id, CancellationToken ct) =>
        await Project(db.Warehouses.AsNoTracking().Where(w => w.Id == id)).FirstOrDefaultAsync(ct)
        ?? throw new NotFoundException("Warehouse", id);

    public async Task<WarehouseDto> CreateAsync(SaveWarehouseRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var code = request.Code.Trim().ToUpperInvariant();
        await EnsureUniqueCodeAsync(code, null, ct);

        var warehouse = new Warehouse { Code = code, Name = request.Name.Trim(), Location = request.Location?.Trim(), IsActive = request.IsActive };
        db.Warehouses.Add(warehouse);
        await db.SaveChangesAsync(ct);
        return await GetAsync(warehouse.Id, ct);
    }

    public async Task<WarehouseDto> UpdateAsync(Guid id, SaveWarehouseRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var warehouse = await db.Warehouses.FindAsync([id], ct) ?? throw new NotFoundException("Warehouse", id);
        var code = request.Code.Trim().ToUpperInvariant();
        await EnsureUniqueCodeAsync(code, id, ct);

        warehouse.Code = code;
        warehouse.Name = request.Name.Trim();
        warehouse.Location = request.Location?.Trim();
        warehouse.IsActive = request.IsActive;
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var warehouse = await db.Warehouses.FindAsync([id], ct) ?? throw new NotFoundException("Warehouse", id);
        if (await db.StockMovements.AnyAsync(m => m.WarehouseId == id, ct))
            throw new ConflictException("This warehouse has stock history. Deactivate it instead.");
        db.Warehouses.Remove(warehouse);
        await db.SaveChangesAsync(ct);
    }

    private IQueryable<WarehouseDto> Project(IQueryable<Warehouse> q) =>
        q.Select(w => new WarehouseDto(w.Id, w.Code, w.Name, w.Location, w.IsActive,
            db.StockLevels.Where(l => l.WarehouseId == w.Id).Sum(l => (decimal?)l.Quantity) ?? 0));

    private async Task EnsureUniqueCodeAsync(string code, Guid? exceptId, CancellationToken ct)
    {
        if (await db.Warehouses.AnyAsync(w => w.Code == code && w.Id != exceptId, ct))
            throw new ConflictException($"Warehouse code '{code}' is already used.");
    }
}
