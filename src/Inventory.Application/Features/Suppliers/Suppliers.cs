using FluentValidation;
using Inventory.Application.Common;
using Inventory.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Application.Features.Suppliers;

public record SupplierDto(Guid Id, string Name, string? ContactName, string? Email, string? Phone, string? Address, bool IsActive);

public record SaveSupplierRequest(string Name, string? ContactName, string? Email, string? Phone, string? Address, bool IsActive = true);

public class SupplierQuery : PageRequest
{
    public bool? IsActive { get; set; }
}

public class SaveSupplierValidator : AbstractValidator<SaveSupplierRequest>
{
    public SaveSupplierValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.ContactName).MaximumLength(100);
        RuleFor(x => x.Email).MaximumLength(256).EmailAddress().When(x => !string.IsNullOrWhiteSpace(x.Email));
        RuleFor(x => x.Phone).MaximumLength(50);
        RuleFor(x => x.Address).MaximumLength(500);
    }
}

public class SupplierService(IAppDbContext db, IValidationService validation)
{
    public async Task<PagedResult<SupplierDto>> GetPagedAsync(SupplierQuery query, CancellationToken ct)
    {
        var q = db.Suppliers.AsNoTracking();
        if (query.Term is { } term)
            q = q.Where(s => s.Name.Contains(term) || (s.ContactName != null && s.ContactName.Contains(term)) || (s.Email != null && s.Email.Contains(term)));
        if (query.IsActive is { } active)
            q = q.Where(s => s.IsActive == active);

        return await q.OrderByDir(s => s.Name, query.SortDesc)
            .Select(s => new SupplierDto(s.Id, s.Name, s.ContactName, s.Email, s.Phone, s.Address, s.IsActive))
            .ToPagedAsync(query, ct);
    }

    public async Task<SupplierDto> GetAsync(Guid id, CancellationToken ct)
    {
        var s = await db.Suppliers.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("Supplier", id);
        return ToDto(s);
    }

    public async Task<SupplierDto> CreateAsync(SaveSupplierRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var supplier = new Supplier { Name = request.Name.Trim() };
        Apply(supplier, request);
        db.Suppliers.Add(supplier);
        await db.SaveChangesAsync(ct);
        return ToDto(supplier);
    }

    public async Task<SupplierDto> UpdateAsync(Guid id, SaveSupplierRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var supplier = await db.Suppliers.FindAsync([id], ct) ?? throw new NotFoundException("Supplier", id);
        Apply(supplier, request);
        await db.SaveChangesAsync(ct);
        return ToDto(supplier);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var supplier = await db.Suppliers.FindAsync([id], ct) ?? throw new NotFoundException("Supplier", id);
        if (await db.Products.AnyAsync(p => p.SupplierId == id, ct))
            throw new ConflictException("This supplier is linked to products. Deactivate it instead.");
        db.Suppliers.Remove(supplier);
        await db.SaveChangesAsync(ct);
    }

    private static void Apply(Supplier s, SaveSupplierRequest r)
    {
        s.Name = r.Name.Trim();
        s.ContactName = r.ContactName?.Trim();
        s.Email = string.IsNullOrWhiteSpace(r.Email) ? null : r.Email.Trim();
        s.Phone = r.Phone?.Trim();
        s.Address = r.Address?.Trim();
        s.IsActive = r.IsActive;
    }

    private static SupplierDto ToDto(Supplier s) => new(s.Id, s.Name, s.ContactName, s.Email, s.Phone, s.Address, s.IsActive);
}
