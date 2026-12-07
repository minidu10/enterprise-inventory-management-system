using Inventory.Domain.Common;

namespace Inventory.Domain.Entities;

public class Category : AuditableEntity
{
    public required string Name { get; set; }
    public string? Description { get; set; }
    public ICollection<Product> Products { get; } = [];
}

public class Supplier : AuditableEntity
{
    public required string Name { get; set; }
    public string? ContactName { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Warehouse : AuditableEntity
{
    public required string Code { get; set; }
    public required string Name { get; set; }
    public string? Location { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Product : AuditableEntity
{
    public required string Sku { get; set; }
    public required string Name { get; set; }
    public string? Description { get; set; }
    public string? Barcode { get; set; }

    public Guid CategoryId { get; set; }
    public Category? Category { get; set; }

    public Guid? SupplierId { get; set; }
    public Supplier? Supplier { get; set; }

    /// <summary>Unit of measure, e.g. pcs, kg, box.</summary>
    public string Unit { get; set; } = "pcs";
    public decimal CostPrice { get; set; }
    public decimal SalePrice { get; set; }

    /// <summary>When total stock falls to this level or below, the product is "low stock". 0 disables the alert.</summary>
    public decimal ReorderLevel { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<StockLevel> StockLevels { get; } = [];
}
