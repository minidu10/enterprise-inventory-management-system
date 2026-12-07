using System.Security.Claims;
using System.Text;
using Inventory.Application.Common;
using Inventory.Application.Features.Users;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Inventory.Infrastructure.Identity;

public class AppUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = "";
    public bool IsActive { get; set; } = true;
}

public class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "Inventory.Api";
    public string Audience { get; set; } = "Inventory.Web";

    /// <summary>Signing key, at least 32 characters. Never commit a real one: use user-secrets or an environment variable (Jwt__Key).</summary>
    public string Key { get; set; } = "";
    public int ExpiryMinutes { get; set; } = 60;

    public void Validate()
    {
        if (string.IsNullOrWhiteSpace(Key) || Key.Length < 32)
            throw new InvalidOperationException("Jwt:Key must be set and at least 32 characters long (set it with user-secrets or the Jwt__Key environment variable).");
    }
}

internal sealed class IdentityService(
    UserManager<AppUser> userManager,
    IOptions<JwtOptions> jwtOptions,
    IValidationService validation,
    ICurrentUser currentUser,
    TimeProvider clock) : IIdentityService
{
    private const string InvalidLogin = "Invalid email or password.";

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);

        var user = await userManager.FindByEmailAsync(request.Email.Trim());
        if (user is null || !user.IsActive)
            throw new AuthenticationFailedException(InvalidLogin);

        if (await userManager.IsLockedOutAsync(user))
            throw new AuthenticationFailedException("Account is locked because of too many failed attempts. Try again later.");

        if (!await userManager.CheckPasswordAsync(user, request.Password))
        {
            await userManager.AccessFailedAsync(user);
            throw new AuthenticationFailedException(InvalidLogin);
        }

        await userManager.ResetAccessFailedCountAsync(user);
        var roles = (await userManager.GetRolesAsync(user)).ToList();
        var (token, expires) = CreateToken(user, roles);
        return new AuthResponse(token, expires, ToDto(user, roles));
    }

    public async Task<UserDto> GetUserAsync(Guid id, CancellationToken ct)
    {
        var user = await userManager.FindByIdAsync(id.ToString()) ?? throw new NotFoundException("User", id);
        return ToDto(user, (await userManager.GetRolesAsync(user)).ToList());
    }

    public async Task<IReadOnlyList<UserDto>> GetUsersAsync(CancellationToken ct)
    {
        var users = await userManager.Users.AsNoTracking().OrderBy(u => u.FullName).ToListAsync(ct);
        var result = new List<UserDto>(users.Count);
        foreach (var user in users)
            result.Add(ToDto(user, (await userManager.GetRolesAsync(user)).ToList()));
        return result;
    }

    public async Task<UserDto> CreateUserAsync(CreateUserRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var email = request.Email.Trim();
        if (await userManager.FindByEmailAsync(email) is not null)
            throw new ConflictException($"A user with email '{email}' already exists.");

        var user = new AppUser { UserName = email, Email = email, FullName = request.FullName.Trim(), EmailConfirmed = true };
        EnsureSucceeded(await userManager.CreateAsync(user, request.Password));
        EnsureSucceeded(await userManager.AddToRoleAsync(user, request.Role));
        return ToDto(user, [request.Role]);
    }

    public async Task<UserDto> UpdateUserAsync(Guid id, UpdateUserRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var user = await userManager.FindByIdAsync(id.ToString()) ?? throw new NotFoundException("User", id);

        var isSelf = currentUser.UserId == user.Id.ToString();
        if (isSelf && !request.IsActive)
            throw new ConflictException("You cannot deactivate your own account.");
        if (isSelf && request.Role != Roles.Admin)
            throw new ConflictException("You cannot remove your own Admin role.");

        user.FullName = request.FullName.Trim();
        user.IsActive = request.IsActive;
        EnsureSucceeded(await userManager.UpdateAsync(user));

        var currentRoles = await userManager.GetRolesAsync(user);
        if (!(currentRoles.Count == 1 && currentRoles[0] == request.Role))
        {
            EnsureSucceeded(await userManager.RemoveFromRolesAsync(user, currentRoles));
            EnsureSucceeded(await userManager.AddToRoleAsync(user, request.Role));
        }
        return ToDto(user, [request.Role]);
    }

    public async Task ResetPasswordAsync(Guid id, ResetPasswordRequest request, CancellationToken ct)
    {
        await validation.ValidateAsync(request, ct);
        var user = await userManager.FindByIdAsync(id.ToString()) ?? throw new NotFoundException("User", id);
        EnsureSucceeded(await userManager.RemovePasswordAsync(user));
        EnsureSucceeded(await userManager.AddPasswordAsync(user, request.NewPassword));
        await userManager.SetLockoutEndDateAsync(user, null);
    }

    private (string Token, DateTimeOffset ExpiresAt) CreateToken(AppUser user, IEnumerable<string> roles)
    {
        var options = jwtOptions.Value;
        var expires = clock.GetUtcNow().AddMinutes(options.ExpiryMinutes);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email ?? ""),
            new(JwtRegisteredClaimNames.Name, user.FullName),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
        };
        claims.AddRange(roles.Select(r => new Claim("role", r)));

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = options.Issuer,
            Audience = options.Audience,
            Subject = new ClaimsIdentity(claims),
            Expires = expires.UtcDateTime,
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(options.Key)), SecurityAlgorithms.HmacSha256),
        };
        return (new JsonWebTokenHandler().CreateToken(descriptor), expires);
    }

    private static UserDto ToDto(AppUser u, IReadOnlyList<string> roles) =>
        new(u.Id, u.Email ?? "", u.FullName, roles, u.IsActive);

    private static void EnsureSucceeded(IdentityResult result)
    {
        if (!result.Succeeded)
            throw new FluentValidation.ValidationException(
                result.Errors.Select(e => new FluentValidation.Results.ValidationFailure(
                    e.Code.StartsWith("Password", StringComparison.Ordinal) ? "Password" : "", e.Description)));
    }
}
