using FluentValidation;
using Inventory.Application.Common;
using Inventory.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Application.Features.Categories;

public record CategoryDto(Guid Id, string Name, string? Description, int ProductCount);

public record SaveCategoryRequest(string Name, string? Description);

public class SaveCategoryValidator : AbstractValidator<SaveCategoryRequest>
{
    public SaveCategoryValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Description).MaximumLength(500);
    }
}

public class CategoryService(IAppDbContext db, IValidationService validation)
{
    public async Task<IReadOnlyList<CategoryDto>> GetAllAsync(CancellationToken ct) =>
        await db.Categories.AsNoTracking()
            .OrderBy(c => c.Name)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Description, c.Products.Count))
            .ToListAsync(ct);

    public async Task<CategoryDto> GetAsync(Guid id, CancellationToken ct) =>
        await db.Categories.AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Description, c.Products.Count))
            .FirstOrDefaultAsync(ct)
        ?? throw new NotFoundException("Category", id);

    public async Task<CategoryDto> CreateAsync(SaveCategoryRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var name = request.Name.Trim();
        await EnsureUniqueNameAsync(name, null, ct);

        var category = new Category { Name = name, Description = request.Description?.Trim() };
        db.Categories.Add(category);
        await db.SaveChangesAsync(ct);
        return new CategoryDto(category.Id, category.Name, category.Description, 0);
    }

    public async Task<CategoryDto> UpdateAsync(Guid id, SaveCategoryRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var category = await db.Categories.FindAsync([id], ct) ?? throw new NotFoundException("Category", id);
        var name = request.Name.Trim();
        await EnsureUniqueNameAsync(name, id, ct);

        category.Name = name;
        category.Description = request.Description?.Trim();
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var category = await db.Categories.FindAsync([id], ct) ?? throw new NotFoundException("Category", id);
        if (await db.Products.AnyAsync(p => p.CategoryId == id, ct))
            throw new ConflictException("This category still has products. Move or delete them first.");
        db.Categories.Remove(category);
        await db.SaveChangesAsync(ct);
    }

    private async Task EnsureUniqueNameAsync(string name, Guid? exceptId, CancellationToken ct)
    {
        if (await db.Categories.AnyAsync(c => c.Name == name && c.Id != exceptId, ct))
            throw new ConflictException($"A category named '{name}' already exists.");
    }
}
