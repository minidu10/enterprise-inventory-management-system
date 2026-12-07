namespace Inventory.Domain.Common;

public abstract class BaseEntity
{
    public Guid Id { get; set; }
}

/// <summary>Entity with audit fields (filled automatically on save) and an optimistic-concurrency token.</summary>
public abstract class AuditableEntity : BaseEntity
{
    public DateTimeOffset CreatedAt { get; set; }
    public string? CreatedBy { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
    public string? UpdatedBy { get; set; }
    public byte[] RowVersion { get; set; } = [];
}

/// <summary>A business rule was broken (for example: not enough stock).</summary>
public class DomainException(string message) : Exception(message);
