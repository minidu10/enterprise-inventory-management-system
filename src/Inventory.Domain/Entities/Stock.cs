using Inventory.Domain.Common;

namespace Inventory.Domain.Entities;

/// <summary>Current quantity of one product in one warehouse.</summary>
public class StockLevel : BaseEntity
{
    public Guid ProductId { get; set; }
    public Product? Product { get; set; }

    public Guid WarehouseId { get; set; }
    public Warehouse? Warehouse { get; set; }

    public decimal Quantity { get; private set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public byte[] RowVersion { get; set; } = [];

    public void Increase(decimal quantity)
    {
        EnsurePositive(quantity);
        Quantity += quantity;
    }

    public void Decrease(decimal quantity)
    {
        EnsurePositive(quantity);
        if (quantity > Quantity)
            throw new DomainException($"Insufficient stock. Available: {Quantity:0.###}, requested: {quantity:0.###}.");
        Quantity -= quantity;
    }

    /// <summary>Sets the quantity after a physical count and returns the difference.</summary>
    public decimal SetTo(decimal newQuantity)
    {
        if (newQuantity < 0)
            throw new DomainException("Quantity cannot be negative.");
        var delta = newQuantity - Quantity;
        Quantity = newQuantity;
        return delta;
    }

    private static void EnsurePositive(decimal quantity)
    {
        if (quantity <= 0)
            throw new DomainException("Quantity must be greater than zero.");
    }
}

public enum MovementType
{
    Receipt = 1,
    Issue = 2,
    Adjustment = 3,
    TransferIn = 4,
    TransferOut = 5,
}

/// <summary>Immutable history record of every stock change.</summary>
public class StockMovement : BaseEntity
{
    public Guid ProductId { get; set; }
    public Product? Product { get; set; }

    public Guid WarehouseId { get; set; }
    public Warehouse? Warehouse { get; set; }

    public MovementType Type { get; set; }

    /// <summary>Signed change: positive adds stock, negative removes it.</summary>
    public decimal Quantity { get; set; }
    public decimal BalanceAfter { get; set; }

    public string? Reference { get; set; }
    public string? Note { get; set; }
    public DateTimeOffset OccurredAt { get; set; }
    public string? PerformedBy { get; set; }
}
