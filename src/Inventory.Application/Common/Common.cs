using FluentValidation;
using Inventory.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Inventory.Application.Common;

public interface IAppDbContext
{
    DbSet<Category> Categories { get; }
    DbSet<Supplier> Suppliers { get; }
    DbSet<Warehouse> Warehouses { get; }
    DbSet<Product> Products { get; }
    DbSet<StockLevel> StockLevels { get; }
    DbSet<StockMovement> StockMovements { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

public interface ICurrentUser
{
    string? UserId { get; }
    string? UserName { get; }
}

public class NotFoundException(string entity, object key) : Exception($"{entity} '{key}' was not found.");

public class ConflictException(string message) : Exception(message);

public class AuthenticationFailedException(string message) : Exception(message);

/// <summary>Paging / search / sort parameters bound from the query string.</summary>
public class PageRequest
{
    private const int MaxPageSize = 200;

    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public string? SortBy { get; set; }
    public bool SortDesc { get; set; }

    internal int SafePage => Math.Max(1, Page);
    internal int SafePageSize => Math.Clamp(PageSize, 1, MaxPageSize);
    internal string? Term => string.IsNullOrWhiteSpace(Search) ? null : Search.Trim();
}

public record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount)
{
    public int TotalPages => PageSize == 0 ? 0 : (int)Math.Ceiling(TotalCount / (double)PageSize);
}

public static class QueryableExtensions
{
    public static async Task<PagedResult<T>> ToPagedAsync<T>(this IQueryable<T> query, PageRequest request, CancellationToken ct)
    {
        var total = await query.CountAsync(ct);
        var items = await query
            .Skip((request.SafePage - 1) * request.SafePageSize)
            .Take(request.SafePageSize)
            .ToListAsync(ct);
        return new PagedResult<T>(items, request.SafePage, request.SafePageSize, total);
    }

    public static IQueryable<T> OrderByDir<T, TKey>(this IQueryable<T> query, System.Linq.Expressions.Expression<Func<T, TKey>> key, bool desc) =>
        desc ? query.OrderByDescending(key) : query.OrderBy(key);
}

public interface IValidationService
{
    Task ValidateAsync<T>(T model, CancellationToken ct);
}

/// <summary>Runs the FluentValidation validator registered for a request type (if any) and throws on failure.</summary>
internal sealed class ValidationService(IServiceProvider services) : IValidationService
{
    public async Task ValidateAsync<T>(T model, CancellationToken ct)
    {
        var validator = services.GetService<IValidator<T>>();
        if (validator is not null)
            await validator.ValidateAndThrowAsync(model, ct);
    }
}

public static class Roles
{
    public const string Admin = "Admin";
    public const string Manager = "Manager";
    public const string Staff = "Staff";
    public static readonly string[] All = [Admin, Manager, Staff];
}

public static class Policies
{
    /// <summary>Admins and managers can change master data (products, warehouses, ...).</summary>
    public const string CanManage = "CanManage";
    public const string AdminOnly = "AdminOnly";
}
