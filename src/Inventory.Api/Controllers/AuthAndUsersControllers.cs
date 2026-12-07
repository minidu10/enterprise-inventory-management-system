using Inventory.Application.Common;
using Inventory.Application.Features.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Inventory.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
public class AuthController(IIdentityService identity, ICurrentUser currentUser) : ControllerBase
{
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    public Task<AuthResponse> Login(LoginRequest request, CancellationToken ct) => identity.LoginAsync(request, ct);

    [HttpGet("me")]
    public Task<UserDto> Me(CancellationToken ct) => identity.GetUserAsync(Guid.Parse(currentUser.UserId!), ct);
}

[ApiController]
[Route("api/v1/users")]
[Authorize(Policy = Policies.AdminOnly)]
public class UsersController(IIdentityService identity) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<UserDto>> GetAll(CancellationToken ct) => identity.GetUsersAsync(ct);

    [HttpGet("{id:guid}")]
    public Task<UserDto> Get(Guid id, CancellationToken ct) => identity.GetUserAsync(id, ct);

    [HttpPost]
    public async Task<ActionResult<UserDto>> Create(CreateUserRequest request, CancellationToken ct)
    {
        var user = await identity.CreateUserAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { id = user.Id }, user);
    }

    [HttpPut("{id:guid}")]
    public Task<UserDto> Update(Guid id, UpdateUserRequest request, CancellationToken ct) => identity.UpdateUserAsync(id, request, ct);

    [HttpPost("{id:guid}/reset-password")]
    public async Task<IActionResult> ResetPassword(Guid id, ResetPasswordRequest request, CancellationToken ct)
    {
        await identity.ResetPasswordAsync(id, request, ct);
        return NoContent();
    }
}
