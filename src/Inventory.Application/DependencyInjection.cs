using FluentValidation;
using Inventory.Application.Common;
using Inventory.Application.Features.Categories;
using Inventory.Application.Features.Dashboard;
using Inventory.Application.Features.Products;
using Inventory.Application.Features.Stock;
using Inventory.Application.Features.Suppliers;
using Inventory.Application.Features.Warehouses;
using Microsoft.Extensions.DependencyInjection;

namespace Inventory.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssembly(typeof(DependencyInjection).Assembly, includeInternalTypes: true);
        services.AddScoped<IValidationService, ValidationService>();

        services.AddScoped<CategoryService>();
        services.AddScoped<SupplierService>();
        services.AddScoped<WarehouseService>();
        services.AddScoped<ProductService>();
        services.AddScoped<StockService>();
        services.AddScoped<DashboardService>();
        return services;
    }
}
