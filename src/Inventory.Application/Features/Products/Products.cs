using FluentValidation;
using Inventory.Application.Common;
using Inventory.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Application.Features.Products;

public record ProductDto(
    Guid Id,
    string Sku,
    string Name,
    string? Description,
    string? Barcode,
    Guid CategoryId,
    string CategoryName,
    Guid? SupplierId,
    string? SupplierName,
    string Unit,
    decimal CostPrice,
    decimal SalePrice,
    decimal ReorderLevel,
    bool IsActive,
    decimal TotalQuantity)
{
    public bool IsLowStock => ReorderLevel > 0 && TotalQuantity <= ReorderLevel;
}

public record SaveProductRequest(
    string Sku,
    string Name,
    string? Description,
    string? Barcode,
    Guid CategoryId,
    Guid? SupplierId,
    string Unit,
    decimal CostPrice,
    decimal SalePrice,
    decimal ReorderLevel,
    bool IsActive = true);

public class ProductQuery : PageRequest
{
    public Guid? CategoryId { get; set; }
    public Guid? SupplierId { get; set; }
    public bool? IsActive { get; set; }
    public bool LowStockOnly { get; set; }
}

public class SaveProductValidator : AbstractValidator<SaveProductRequest>
{
    public SaveProductValidator()
    {
        RuleFor(x => x.Sku).NotEmpty().MaximumLength(50);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Description).MaximumLength(1000);
        RuleFor(x => x.Barcode).MaximumLength(50);
        RuleFor(x => x.CategoryId).NotEmpty();
        RuleFor(x => x.Unit).NotEmpty().MaximumLength(20);
        RuleFor(x => x.CostPrice).GreaterThanOrEqualTo(0).PrecisionScale(18, 2, true);
        RuleFor(x => x.SalePrice).GreaterThanOrEqualTo(0).PrecisionScale(18, 2, true);
        RuleFor(x => x.ReorderLevel).GreaterThanOrEqualTo(0).PrecisionScale(18, 3, true);
    }
}

public class ProductService(IAppDbContext db, IValidationService validation)
{
    public async Task<PagedResult<ProductDto>> GetPagedAsync(ProductQuery query, CancellationToken ct)
    {
        var q = db.Products.AsNoTracking();

        if (query.Term is { } term)
            q = q.Where(p => p.Name.Contains(term) || p.Sku.Contains(term) || (p.Barcode != null && p.Barcode.Contains(term)));
        if (query.CategoryId is { } categoryId)
            q = q.Where(p => p.CategoryId == categoryId);
        if (query.SupplierId is { } supplierId)
            q = q.Where(p => p.SupplierId == supplierId);
        if (query.IsActive is { } active)
            q = q.Where(p => p.IsActive == active);
        if (query.LowStockOnly)
            q = q.Where(p => p.ReorderLevel > 0 && (p.StockLevels.Sum(l => (decimal?)l.Quantity) ?? 0) <= p.ReorderLevel);

        // Sort before projecting so EF Core can translate it to SQL.
        q = query.SortBy?.ToLowerInvariant() switch
        {
            "sku" => q.OrderByDir(p => p.Sku, query.SortDesc),
            "category" => q.OrderByDir(p => p.Category!.Name, query.SortDesc),
            "saleprice" => q.OrderByDir(p => p.SalePrice, query.SortDesc),
            "quantity" => q.OrderByDir(p => p.StockLevels.Sum(l => (decimal?)l.Quantity) ?? 0, query.SortDesc),
            _ => q.OrderByDir(p => p.Name, query.SortDesc),
        };

        return await Project(q).ToPagedAsync(query, ct);
    }

    public async Task<ProductDto> GetAsync(Guid id, CancellationToken ct) =>
        await Project(db.Products.AsNoTracking().Where(p => p.Id == id)).FirstOrDefaultAsync(ct)
        ?? throw new NotFoundException("Product", id);

    public async Task<ProductDto> CreateAsync(SaveProductRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var sku = request.Sku.Trim().ToUpperInvariant();
        await EnsureValidAsync(request, sku, null, ct);

        var product = new Product { Sku = sku, Name = request.Name.Trim() };
        Apply(product, request, sku);
        db.Products.Add(product);
        await db.SaveChangesAsync(ct);
        return await GetAsync(product.Id, ct);
    }

    public async Task<ProductDto> UpdateAsync(Guid id, SaveProductRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var product = await db.Products.FindAsync([id], ct) ?? throw new NotFoundException("Product", id);
        var sku = request.Sku.Trim().ToUpperInvariant();
        await EnsureValidAsync(request, sku, id, ct);

        Apply(product, request, sku);
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var product = await db.Products.FindAsync([id], ct) ?? throw new NotFoundException("Product", id);
        if (await db.StockMovements.AnyAsync(m => m.ProductId == id, ct))
            throw new ConflictException("This product has stock history. Deactivate it instead.");
        db.Products.Remove(product);
        await db.SaveChangesAsync(ct);
    }

    private async Task EnsureValidAsync(SaveProductRequest r, string sku, Guid? exceptId, CancellationToken ct)
    {
        if (await db.Products.AnyAsync(p => p.Sku == sku && p.Id != exceptId, ct))
            throw new ConflictException($"SKU '{sku}' is already used by another product.");

        var barcode = string.IsNullOrWhiteSpace(r.Barcode) ? null : r.Barcode.Trim();
        if (barcode is not null && await db.Products.AnyAsync(p => p.Barcode == barcode && p.Id != exceptId, ct))
            throw new ConflictException($"Barcode '{barcode}' is already used by another product.");

        if (!await db.Categories.AnyAsync(c => c.Id == r.CategoryId, ct))
            throw new NotFoundException("Category", r.CategoryId);
        if (r.SupplierId is { } supplierId && !await db.Suppliers.AnyAsync(s => s.Id == supplierId, ct))
            throw new NotFoundException("Supplier", supplierId);
    }

    private static void Apply(Product p, SaveProductRequest r, string sku)
    {
        p.Sku = sku;
        p.Name = r.Name.Trim();
        p.Description = r.Description?.Trim();
        p.Barcode = string.IsNullOrWhiteSpace(r.Barcode) ? null : r.Barcode.Trim();
        p.CategoryId = r.CategoryId;
        p.SupplierId = r.SupplierId;
        p.Unit = r.Unit.Trim();
        p.CostPrice = r.CostPrice;
        p.SalePrice = r.SalePrice;
        p.ReorderLevel = r.ReorderLevel;
        p.IsActive = r.IsActive;
    }

    private static IQueryable<ProductDto> Project(IQueryable<Product> q) =>
        q.Select(p => new ProductDto(
            p.Id, p.Sku, p.Name, p.Description, p.Barcode,
            p.CategoryId, p.Category!.Name,
            p.SupplierId, p.Supplier != null ? p.Supplier.Name : null,
            p.Unit, p.CostPrice, p.SalePrice, p.ReorderLevel, p.IsActive,
            p.StockLevels.Sum(l => (decimal?)l.Quantity) ?? 0));
}
