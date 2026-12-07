using Inventory.Application.Common;
using Inventory.Application.Features.Dashboard;
using Inventory.Application.Features.Stock;
using Microsoft.AspNetCore.Mvc;

namespace Inventory.Api.Controllers;

// Any logged-in user (Admin, Manager, Staff) can move stock. Every change is recorded in the movement history.

[ApiController]
[Route("api/v1/stock")]
public class StockController(StockService service) : ControllerBase
{
    [HttpGet("levels")]
    public Task<PagedResult<StockLevelDto>> Levels([FromQuery] StockLevelQuery query, CancellationToken ct) => service.GetLevelsAsync(query, ct);

    [HttpGet("movements")]
    public Task<PagedResult<StockMovementDto>> Movements([FromQuery] MovementQuery query, CancellationToken ct) => service.GetMovementsAsync(query, ct);

    [HttpPost("receive")]
    public Task<StockLevelDto> Receive(StockChangeRequest request, CancellationToken ct) => service.ReceiveAsync(request, ct);

    [HttpPost("issue")]
    public Task<StockLevelDto> Issue(StockChangeRequest request, CancellationToken ct) => service.IssueAsync(request, ct);

    [HttpPost("adjust")]
    public Task<StockLevelDto> Adjust(StockAdjustRequest request, CancellationToken ct) => service.AdjustAsync(request, ct);

    [HttpPost("transfer")]
    public async Task<IActionResult> Transfer(StockTransferRequest request, CancellationToken ct)
    {
        await service.TransferAsync(request, ct);
        return NoContent();
    }
}

[ApiController]
[Route("api/v1/dashboard")]
public class DashboardController(DashboardService service) : ControllerBase
{
    [HttpGet]
    public Task<DashboardDto> Get(CancellationToken ct) => service.GetAsync(ct);
}
