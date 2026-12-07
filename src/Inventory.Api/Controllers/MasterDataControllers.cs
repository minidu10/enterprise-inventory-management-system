using Inventory.Application.Common;
using Inventory.Application.Features.Categories;
using Inventory.Application.Features.Products;
using Inventory.Application.Features.Suppliers;
using Inventory.Application.Features.Warehouses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Inventory.Api.Controllers;

// Everyone who is logged in can read. Only Admin / Manager can create, edit or delete.

[ApiController]
[Route("api/v1/categories")]
public class CategoriesController(CategoryService service) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<CategoryDto>> GetAll(CancellationToken ct) => service.GetAllAsync(ct);

    [HttpGet("{id:guid}")]
    public Task<CategoryDto> Get(Guid id, CancellationToken ct) => service.GetAsync(id, ct);

    [HttpPost, Authorize(Policy = Policies.CanManage)]
    public async Task<ActionResult<CategoryDto>> Create(SaveCategoryRequest request, CancellationToken ct)
    {
        var dto = await service.CreateAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { id = dto.Id }, dto);
    }

    [HttpPut("{id:guid}"), Authorize(Policy = Policies.CanManage)]
    public Task<CategoryDto> Update(Guid id, SaveCategoryRequest request, CancellationToken ct) => service.UpdateAsync(id, request, ct);

    [HttpDelete("{id:guid}"), Authorize(Policy = Policies.CanManage)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, ct);
        return NoContent();
    }
}

[ApiController]
[Route("api/v1/suppliers")]
public class SuppliersController(SupplierService service) : ControllerBase
{
    [HttpGet]
    public Task<PagedResult<SupplierDto>> GetPaged([FromQuery] SupplierQuery query, CancellationToken ct) => service.GetPagedAsync(query, ct);

    [HttpGet("{id:guid}")]
    public Task<SupplierDto> Get(Guid id, CancellationToken ct) => service.GetAsync(id, ct);

    [HttpPost, Authorize(Policy = Policies.CanManage)]
    public async Task<ActionResult<SupplierDto>> Create(SaveSupplierRequest request, CancellationToken ct)
    {
        var dto = await service.CreateAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { id = dto.Id }, dto);
    }

    [HttpPut("{id:guid}"), Authorize(Policy = Policies.CanManage)]
    public Task<SupplierDto> Update(Guid id, SaveSupplierRequest request, CancellationToken ct) => service.UpdateAsync(id, request, ct);

    [HttpDelete("{id:guid}"), Authorize(Policy = Policies.CanManage)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, ct);
        return NoContent();
    }
}

[ApiController]
[Route("api/v1/warehouses")]
public class WarehousesController(WarehouseService service) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<WarehouseDto>> GetAll(CancellationToken ct) => service.GetAllAsync(ct);

    [HttpGet("{id:guid}")]
    public Task<WarehouseDto> Get(Guid id, CancellationToken ct) => service.GetAsync(id, ct);

    [HttpPost, Authorize(Policy = Policies.CanManage)]
    public async Task<ActionResult<WarehouseDto>> Create(SaveWarehouseRequest request, CancellationToken ct)
    {
        var dto = await service.CreateAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { id = dto.Id }, dto);
    }

    [HttpPut("{id:guid}"), Authorize(Policy = Policies.CanManage)]
    public Task<WarehouseDto> Update(Guid id, SaveWarehouseRequest request, CancellationToken ct) => service.UpdateAsync(id, request, ct);

    [HttpDelete("{id:guid}"), Authorize(Policy = Policies.CanManage)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, ct);
        return NoContent();
    }
}

[ApiController]
[Route("api/v1/products")]
public class ProductsController(ProductService service) : ControllerBase
{
    [HttpGet]
    public Task<PagedResult<ProductDto>> GetPaged([FromQuery] ProductQuery query, CancellationToken ct) => service.GetPagedAsync(query, ct);

    [HttpGet("{id:guid}")]
    public Task<ProductDto> Get(Guid id, CancellationToken ct) => service.GetAsync(id, ct);

    [HttpPost, Authorize(Policy = Policies.CanManage)]
    public async Task<ActionResult<ProductDto>> Create(SaveProductRequest request, CancellationToken ct)
    {
        var dto = await service.CreateAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { id = dto.Id }, dto);
    }

    [HttpPut("{id:guid}"), Authorize(Policy = Policies.CanManage)]
    public Task<ProductDto> Update(Guid id, SaveProductRequest request, CancellationToken ct) => service.UpdateAsync(id, request, ct);

    [HttpDelete("{id:guid}"), Authorize(Policy = Policies.CanManage)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, ct);
        return NoContent();
    }
}
