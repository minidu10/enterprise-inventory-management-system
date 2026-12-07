using FluentValidation;
using Inventory.Application;
using Inventory.Application.Common;
using Inventory.Application.Features.Stock;
using Inventory.Domain.Common;
using Inventory.Domain.Entities;
using Inventory.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Inventory.UnitTests;

public sealed class StockServiceTests : IDisposable
{
    private readonly ServiceProvider _provider;
    private readonly IServiceScope _scope;
    private readonly AppDbContext _db;
    private readonly StockService _stock;
    private readonly Guid _productId;
    private readonly Guid _mainId;
    private readonly Guid _eastId;

    private sealed class TestUser : ICurrentUser
    {
        public string? UserId => "test-user-id";
        public string? UserName => "tester@inventory.local";
    }

    public StockServiceTests()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton(TimeProvider.System);
        services.AddScoped<ICurrentUser, TestUser>();
        var dbName = Guid.NewGuid().ToString();
        services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase(dbName));
        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());
        services.AddApplication();

        _provider = services.BuildServiceProvider();
        _scope = _provider.CreateScope();
        _db = _scope.ServiceProvider.GetRequiredService<AppDbContext>();
        _stock = _scope.ServiceProvider.GetRequiredService<StockService>();

        var category = new Category { Name = "Test" };
        var product = new Product { Sku = "SKU-1", Name = "Widget", Category = category, ReorderLevel = 5 };
        var main = new Warehouse { Code = "MAIN", Name = "Main" };
        var east = new Warehouse { Code = "EAST", Name = "East" };
        _db.AddRange(category, product, main, east);
        _db.SaveChanges();

        _productId = product.Id;
        _mainId = main.Id;
        _eastId = east.Id;
    }

    [Fact]
    public async Task Receive_creates_level_and_movement()
    {
        var level = await _stock.ReceiveAsync(new StockChangeRequest(_productId, _mainId, 10, "PO-1", null), default);

        Assert.Equal(10, level.Quantity);
        var movement = await _db.StockMovements.SingleAsync();
        Assert.Equal(MovementType.Receipt, movement.Type);
        Assert.Equal(10, movement.Quantity);
        Assert.Equal(10, movement.BalanceAfter);
        Assert.Equal("PO-1", movement.Reference);
        Assert.Equal("tester@inventory.local", movement.PerformedBy);
    }

    [Fact]
    public async Task Issue_more_than_available_is_rejected_and_nothing_changes()
    {
        await _stock.ReceiveAsync(new StockChangeRequest(_productId, _mainId, 3, null, null), default);

        await Assert.ThrowsAsync<DomainException>(() =>
            _stock.IssueAsync(new StockChangeRequest(_productId, _mainId, 5, null, null), default));

        _db.ChangeTracker.Clear();
        Assert.Equal(3, (await _db.StockLevels.SingleAsync()).Quantity);
        Assert.Equal(1, await _db.StockMovements.CountAsync());
    }

    [Fact]
    public async Task Issue_reduces_stock_with_negative_movement()
    {
        await _stock.ReceiveAsync(new StockChangeRequest(_productId, _mainId, 10, null, null), default);
        var level = await _stock.IssueAsync(new StockChangeRequest(_productId, _mainId, 4, "SO-9", null), default);

        Assert.Equal(6, level.Quantity);
        var issue = await _db.StockMovements.SingleAsync(m => m.Type == MovementType.Issue);
        Assert.Equal(-4, issue.Quantity);
        Assert.Equal(6, issue.BalanceAfter);
    }

    [Fact]
    public async Task Transfer_moves_stock_between_warehouses()
    {
        await _stock.ReceiveAsync(new StockChangeRequest(_productId, _mainId, 10, null, null), default);
        await _stock.TransferAsync(new StockTransferRequest(_productId, _mainId, _eastId, 4, "TR-1", null), default);

        Assert.Equal(6, (await _db.StockLevels.SingleAsync(l => l.WarehouseId == _mainId)).Quantity);
        Assert.Equal(4, (await _db.StockLevels.SingleAsync(l => l.WarehouseId == _eastId)).Quantity);
        Assert.Equal(1, await _db.StockMovements.CountAsync(m => m.Type == MovementType.TransferOut && m.Quantity == -4));
        Assert.Equal(1, await _db.StockMovements.CountAsync(m => m.Type == MovementType.TransferIn && m.Quantity == 4));
    }

    [Fact]
    public async Task Transfer_to_same_warehouse_fails_validation()
    {
        await Assert.ThrowsAsync<ValidationException>(() =>
            _stock.TransferAsync(new StockTransferRequest(_productId, _mainId, _mainId, 1, null, null), default));
    }

    [Fact]
    public async Task Adjust_records_the_difference()
    {
        await _stock.ReceiveAsync(new StockChangeRequest(_productId, _mainId, 10, null, null), default);
        var level = await _stock.AdjustAsync(new StockAdjustRequest(_productId, _mainId, 7, "Damaged items", null), default);

        Assert.Equal(7, level.Quantity);
        var adjustment = await _db.StockMovements.SingleAsync(m => m.Type == MovementType.Adjustment);
        Assert.Equal(-3, adjustment.Quantity);
    }

    [Fact]
    public async Task Inactive_product_cannot_receive_stock()
    {
        var product = await _db.Products.SingleAsync();
        product.IsActive = false;
        await _db.SaveChangesAsync();

        await Assert.ThrowsAsync<DomainException>(() =>
            _stock.ReceiveAsync(new StockChangeRequest(_productId, _mainId, 1, null, null), default));
    }

    [Fact]
    public async Task Zero_quantity_fails_validation()
    {
        await Assert.ThrowsAsync<ValidationException>(() =>
            _stock.ReceiveAsync(new StockChangeRequest(_productId, _mainId, 0, null, null), default));
    }

    public void Dispose()
    {
        _scope.Dispose();
        _provider.Dispose();
    }
}
