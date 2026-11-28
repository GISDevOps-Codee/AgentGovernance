---
name: dotnet-aspnetcore-webapi-governance
title: "ASP.NET Core Web API Governance"
description: "Enterprise ASP.NET Core .NET 11 Web API, OpenAPI 3.2, async validation, IUnitOfWork boundary, and SignalR resilience governance. USE FOR: Minimal APIs and Controllers in .NET 11, OpenAPI 3.2 schema generation, AsyncValidationAttribute and IAsyncValidatableObject, IAsyncStartupValidator, RFC 9457 ProblemDetails, rate limiting, enforcing Repository and IUnitOfWork boundaries (blocking direct DbContext injection in Application and API layers), and SignalR resilience. DO NOT USE FOR: Blazor UI styling, MAUI/WinForms clients, or offline batch scripts."
license: MIT
metadata:
  version: "1.0.0"
  target_framework: "net11.0"
  language_version: "15.0"
  pillar: "dotnet-aspnetcore-webapi"
  category: "dotnet-aspnetcore"
  signal: ".NET 11 Web API & SignalR enterprise governance: Minimal APIs & Controllers, OpenAPI 3.2 schemas, AsyncValidationAttribute/IAsyncValidatableObject, IAsyncStartupValidator, RFC 9457 ProblemDetails, rate limiting, strict IUnitOfWork/Repository DbContext boundary, SignalR resilience"
---

# ASP.NET Core .NET 11 Web API, `IUnitOfWork` Boundary & SignalR Governance

Use this skill together with [dotnet-webapi](../../plugins/dotnet-aspnetcore/skills/dotnet-webapi/SKILL.md) and [dotnet-csharp15-enterprise-governance](../dotnet-csharp15-enterprise-governance/SKILL.md) when designing, implementing, or auditing ASP.NET Core HTTP APIs and SignalR hubs in **.NET 11 (`net11.0`)**.

---

## 1. Strict `IUnitOfWork` + Repository Layer Boundaries (Zero Direct `DbContext` Injection)

1. **Hard Architectural Ban**:
   - **NEVER** inject `DbContext`, a derived `AppDbContext`, or `DbSet<T>` into Controllers, Minimal API endpoint handlers, SignalR Hubs, Middleware, or Application Command/Query handlers.
   - `DbContext` registrations and EF Core implementations belong **exclusively** inside `*.Infrastructure`.
2. **Write Path (Commands)**:
   - Load and mutate domain aggregates through Domain-defined Aggregate Repository interfaces (`IOrderRepository`).
   - Commit changes once per command via `IUnitOfWork.SaveChangesAsync(cancellationToken)` (or `IUnitOfWork.ExecuteInTransactionAsync` when combining multiple operations).
   - Never call `SaveChangesAsync()` inside individual repository methods (`Add`, `Update`, `Remove`).
3. **Read Path (Queries)**:
   - Define dedicated read-only query port interfaces (`IOrderReadRepository`) in `*.Application` that return immutable DTOs (`OrderResponse`, `PagedResult<OrderSummaryDto>`), never `IQueryable<T>` or tracked EF entities.
   - Implement those read ports in `*.Infrastructure` using `.AsNoTracking()` and SQL-level projection (`Select(...)`).

```csharp
// ALLOWED in Application Layer: Command Handler using Aggregate Repository + IUnitOfWork
public sealed class SubmitOrderCommandHandler(
    IOrderRepository orderRepository,
    IUnitOfWork unitOfWork)
{
    public async Task<CommandResult<OrderSubmittedResponse>> HandleAsync(
        SubmitOrderCommand command,
        CancellationToken cancellationToken)
    {
        Order? order = await orderRepository.GetByIdAsync(command.OrderId, cancellationToken);
        if (order is null)
        {
            return new NotFoundError(nameof(Order), command.OrderId);
        }

        if (!order.TrySubmit(command.SubmittedAtUtc, out string? conflictReason))
        {
            return new ConflictError(conflictReason);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return new OrderSubmittedResponse(order.Id.Value, command.SubmittedAtUtc);
    }
}
```

---

## 2. Minimal APIs & Controllers in .NET 11 with OpenAPI 3.2

1. **Consistency of Endpoint Style**:
   - Match the existing project style (Minimal APIs via `MapGroup` static extension classes or `[ApiController]` Controllers). Default to Minimal APIs for greenfield services.
   - Every endpoint MUST accept `CancellationToken cancellationToken` and forward it to all async calls.
   - Prefer `TypedResults` (`Results<Ok<TResponse>, ValidationProblem, ProblemHttpResult>`) so OpenAPI metadata is inferred at compile time.
2. **OpenAPI 3.2 Schema Generation (`Microsoft.AspNetCore.OpenApi`)**:
   - Use built-in `builder.Services.AddOpenApi()` and `app.MapOpenApi()` (which uses `Microsoft.OpenApi` v3 and supports OpenAPI 3.2 schemas, C# 15 `union` types, and `closed` polymorphic hierarchies).
   - Do **not** add `Swashbuckle.AspNetCore` to `.NET 9+` / `.NET 11` projects unless maintaining an existing legacy dependency.
   - Enable `<GenerateDocumentationFile>true</GenerateDocumentationFile>` and document request/response `sealed record` DTOs with XML `<summary>` comments.

---

## 3. Asynchronous Model & Startup Validation in .NET 11

### 3.1 `AsyncValidationAttribute` & `IAsyncValidatableObject`
* **MUST** register `builder.Services.AddValidation()` for Minimal APIs so synchronous and asynchronous DataAnnotations run automatically before endpoint handlers execute.
* **MUST** derive from `.NET 11` `AsyncValidationAttribute` (`IsValidAsync`) or implement `IAsyncValidatableObject` (`ValidateAsync`) whenever validation requires database or remote I/O—never block with `.Result` or `.GetAwaiter().GetResult()` inside synchronous `IsValid`.

```csharp
using System.ComponentModel.DataAnnotations;

public sealed class UniqueCustomerCodeAttribute : AsyncValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext) =>
        throw new InvalidOperationException("Use asynchronous validation via IsValidAsync.");

    protected override async Task<ValidationResult?> IsValidAsync(
        object? value,
        ValidationContext validationContext,
        CancellationToken cancellationToken)
    {
        if (value is not string code || string.IsNullOrWhiteSpace(code))
        {
            return ValidationResult.Success;
        }

        var readRepo = validationContext.GetRequiredService<ICustomerReadRepository>();
        bool exists = await readRepo.ExistsByCodeAsync(code, cancellationToken);
        return exists
            ? new ValidationResult($"Customer code '{code}' is already in use.", [validationContext.MemberName ?? "Code"])
            : ValidationResult.Success;
    }
}

public sealed record CreateCustomerRequest : IAsyncValidatableObject
{
    [Required, StringLength(32, MinimumLength = 3)]
    [UniqueCustomerCode]
    public required string Code { get; init; }

    [Required, EmailAddress]
    public required string ContactEmail { get; init; }

    public async Task<IEnumerable<ValidationResult>> ValidateAsync(
        ValidationContext validationContext,
        CancellationToken cancellationToken)
    {
        var domainPolicy = validationContext.GetRequiredService<ICustomerDomainPolicy>();
        bool allowed = await domainPolicy.IsDomainAllowedAsync(ContactEmail, cancellationToken);
        return allowed
            ? []
            : [new ValidationResult("Email domain is not permitted for onboarding.", [nameof(ContactEmail)])];
    }
}
```

### 3.2 Startup Options Validation (`IAsyncStartupValidator` & `IAsyncValidateOptions<T>`)
* **MUST** replace obsolete `IStartupValidator` usages with `.NET 11` `IAsyncStartupValidator` and `IAsyncValidateOptions<TOptions>` so startup options validation fails fast without thread-pool blocking.

---

## 4. RFC 9457 ProblemDetails & Rate Limiting

1. **Centralized ProblemDetails (`AddProblemDetails` + `IExceptionHandler`)**:
   - Register `builder.Services.AddProblemDetails()`, `builder.Services.AddExceptionHandler<GlobalApiExceptionHandler>()`, `app.UseExceptionHandler()`, and `app.UseStatusCodePages()`.
   - Never expose raw `exception.ToString()` or stack traces in non-Development environments; include `traceId` / correlation metadata in `ProblemDetails.Extensions`.
2. **Endpoint Rate Limiting (`AddRateLimiter` / `UseRateLimiter`)**:
   - Configure partitioned rate limiters (`RateLimitPartition.GetTokenBucketLimiter` or `GetFixedWindowLimiter` keyed by authenticated user sub/tenant ID or client IP fallback) and set `RejectionStatusCode = StatusCodes.Status429TooManyRequests` with a `ProblemDetails` response and `Retry-After` header.

```csharp
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("DefaultApiPolicy", httpContext =>
    {
        string partitionKey = httpContext.User.Identity?.Name
            ?? httpContext.Connection.RemoteIpAddress?.ToString()
            ?? "anonymous";

        return RateLimitPartition.GetFixedWindowLimiter(partitionKey, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 100,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        });
    });
});
```

---

## 5. SignalR Resilience & Real-Time Governance

When implementing or reviewing SignalR hubs (`Hub<TClient>`) and clients:

1. **Strongly Typed Hubs & Thin Handlers**:
   - Inherit from `Hub<TClient>` (never untyped `Clients.All.SendAsync("magicString", ...)`).
   - Authorize hubs explicitly with `[Authorize("SignalRPolicy")]` and validate tenant/resource membership before joining groups (`Groups.AddToGroupAsync`).
   - Never inject `DbContext` directly into a `Hub`; dispatch through scoped application services or mediators.
2. **Stateful Reconnect & Automatic Reconnection**:
   - Enable stateful reconnect on the server (`app.MapHub<NotificationsHub>("/hubs/notifications", options => options.AllowStatefulReconnects = true);`) and configure bounded `StatefulReconnectBufferSize`.
   - Configure clients with `.WithAutomaticReconnect([TimeSpan.Zero, TimeSpan.FromSeconds(2), TimeSpan.FromSeconds(5), TimeSpan.FromSeconds(15)])` and a fresh `AccessTokenProvider` callback so expired JWTs are renewed before reconnect attempts.
3. **Group Resubscription & Idempotent Delivery**:
   - Because in-memory or Redis backplane group memberships are lost when a connection ID is replaced after a full reconnect (`reconnected` event), clients and hubs MUST re-subscribe to tenant/topic groups on reconnect and include an idempotency/sequence token (`LastSeenSequenceId`) to replay missed events without duplicate processing.

---

## 6. Web API Verification Checklist

- [ ] **Zero Direct `DbContext` in API/Application**: Endpoints, controllers, hubs, and handlers depend only on application interfaces, repositories, and `IUnitOfWork`.
- [ ] **OpenAPI 3.2 & Typed Contracts**: Uses `AddOpenApi()`, `TypedResults` / `ActionResult<T>`, `sealed record` DTOs, `DateTimeOffset`, and `JsonStringEnumConverter`.
- [ ] **Async Validation Wired**: Uses `AddValidation()`, `AsyncValidationAttribute` / `IAsyncValidatableObject` for I/O validation, and `IAsyncStartupValidator` / `IAsyncValidateOptions<T>` for startup checks.
- [ ] **ProblemDetails & Rate Limiting**: Emits RFC 9457 `ProblemDetails` on all `4xx`/`5xx` responses without leaking internal details, and protects endpoints with `RequireAuthorization` and `RequireRateLimiting`.
- [ ] **SignalR Resilience**: Strongly typed `Hub<TClient>`, `[Authorize]`, `AllowStatefulReconnects`, token renewal, and idempotent group resubscription.
