---
name: design-and-architecture-patterns
title: "Design & Architecture Patterns"
description: "Architectural boundaries (Clean/Hexagonal Architecture, CQRS, Vertical Slices), tactical GoF pattern selection matrix (Strategy, Decorator, Adapter, Chain of Responsibility, Factory/Builder, Observer/Domain Events), and distributed resilience patterns (Transactional Outbox, Idempotency, HTTP/gRPC Resilience) for .NET 11 and C# 15. USE FOR: service scaffolding, structural system design, selecting the right GoF or distributed pattern when concrete complexity criteria are met, wiring Transactional Outbox with MassTransit/EF Core, enforcing command/webhook idempotency, and configuring StandardResilienceHandler timeouts/retries/circuit breakers. DO NOT USE FOR: simple CRUD pass-through endpoints, introducing custom per-entity repositories over Shared.Foundation IGenericRepository<T>, or applying GoF patterns speculatively before minimum complexity thresholds are met."
license: MIT
metadata:
  version: "1.0.0"
  target_framework: "net11.0"
  language_version: "15.0"
  pillar: "design-and-architecture-patterns"
  category: "dotnet"
  signal: "Software design and architecture patterns (.NET 11 / C# 15): Clean/Hexagonal Architecture, CQRS, Vertical Slices, GoF selection matrix (Strategy, Decorator, Adapter, Chain of Responsibility, Factory/Builder, Domain Events), Transactional Outbox, Idempotency, HTTP/gRPC StandardResilienceHandler"
---

# Software Design & Architectural Patterns Governance (`.NET 11` / `C# 15`)

Guide structural system design, service scaffolding, tactical Gang-of-Four (GoF) pattern selection, and distributed resilience in `.NET 11` and `C# 15` **without pattern over-engineering**.

> **Precedence & Companion Skills:**
> - **Mandatory `Shared.Foundation` Precedence ([shared-foundation-governance](../shared-foundation-governance/SKILL.md) §1 & §3):** On `SharedFoundation` (`Shared.Foundation`) v4.0.1 services, always use `_unitOfWork.Repository<T>()` (`IGenericRepository<T>`), `_unitOfWork.RawSql` (`IRawSqlExecutor`), `AddSharedFoundation` MediatR pipeline behaviors (`LoggingBehavior`, `CachingBehavior`, `ValidationBehavior`, `IdempotencyBehavior`, `TransactionBehavior`), `IMessageBus` (MassTransit 8.5.12), and `GlobalExceptionMiddleware` rather than inventing duplicate custom infrastructure abstractions.
> - Cross-reference [engineering-principles-guardrails](../engineering-principles-guardrails/SKILL.md) (SOLID/YAGNI/KISS thresholds), [dotnet-csharp15-enterprise-governance](../dotnet-csharp15-enterprise-governance/SKILL.md), and [dotnet-aspnetcore-webapi-governance](../dotnet-aspnetcore-webapi-governance/SKILL.md).

---

## 1. Positive Triggers (When to Load This Skill)

Load and enforce this skill when the task involves:
- Scaffolding a new `.NET 11` microservice, bounded context, or feature module and choosing between Clean/Layered and Vertical Slice organization.
- Separating CQRS read projection paths from transactional write command paths.
- Evaluating whether a recurring design problem warrants a Strategy, Decorator, Adapter, Chain of Responsibility, Factory/Builder, or Domain Event pattern.
- Publishing integration events alongside database state mutations (requiring the Transactional Outbox pattern).
- Hardening external webhooks, payment/financial mutation commands, or message consumers with Idempotency.
- Configuring outbound HTTP or gRPC clients with timeout, exponential backoff retry, and circuit-breaker policies.

## 2. Negative Triggers (Do NOT Trigger When...)

Do **NOT** trigger or force patterns when:
- Implementing a straightforward 1-step CRUD read/write endpoint that has no branching algorithms, external SDK dependencies, or cross-service events.
- Creating custom per-aggregate repository interfaces (`IOrderRepository`) in a `Shared.Foundation` service where `_unitOfWork.Repository<Order>()` already provides the required contract.
- Wrapping MediatR handlers in custom logging, validation, caching, idempotency, or transaction decorators that duplicate `Shared.Foundation`'s built-in 5-stage pipeline.
- Writing EF Core migrations, static DTO mappers, or unit test data builders that need no runtime polymorphism.

---

## 3. Architectural Patterns & Boundary Rules

### 3.1 Clean / Hexagonal Architecture (Ports & Adapters)
- **`Domain` (`*.Domain`):** Contains entities (`BaseEntity`, `AuditableEntity`), value objects (`ValueObject` or `readonly record struct`), `closed` domain state hierarchies, and domain events. **Measurable Rule:** `0` `<PackageReference>` items to EF Core, ASP.NET Core, MassTransit, Redis, or cloud SDKs.
- **`Application` (`*.Application`):** Contains CQRS commands/queries, handlers, `FluentValidation` validators, DTOs, mapping profiles, and outbound port interfaces. **Measurable Rule:** `0` references to `*.Infrastructure` or concrete `DbContext` types; all persistence flows through `IUnitOfWork` (`Repository<T>()`, `RawSql`, `BulkInsert`).
- **`Infrastructure` (`*.Infrastructure`):** Implements Application ports (`BaseDbContext` subclass, `IMessageBus` consumers/outbox, external HTTP/SDK adapters).
- **`API / Presentation` (`*.WebApi` / `*.Api`):** Transport mapping only (Controllers / Minimal APIs, SignalR `BaseNotificationHub`, auth/rate-limiting policies). Dispatches via `IMediator` / `ISender` with **zero** business rules or direct persistence calls.

### 3.2 Command Query Responsibility Segregation (CQRS)
- **Read Queries (`IQuery<TResponse>`):**
  - MUST be 100% side-effect free (`0` state mutations or `SaveChangesAsync` calls).
  - MUST bypass domain aggregate loading and change tracking by projecting directly to immutable DTOs via `_unitOfWork.Repository<T>().GetQueryable().AsNoTracking().Select(...)`, `ProjectTo<TDto>(...)`, or parameterized `_unitOfWork.RawSql.ExecuteQueryAsync<TDto>(...)` / `IQueryProvider`.
- **Write Commands (`ICommand` / `ICommand<TResponse>`):**
  - Load the aggregate via `_unitOfWork.Repository<T>()`, enforce domain invariants (returning a C# 15 `union` outcome or throwing `DomainException` / `BusinessRuleException`), mark state via synchronous `repo.Update(entity)` / `repo.Remove(entity)`, and persist once via `_unitOfWork.SaveChangesAsync(ct)` inside `TransactionBehavior`.

### 3.3 Vertical Slice Organization (Within Clean Boundaries)
- **When to Apply:** When `>= 3` features in an `Application` or `Api` project evolve independently and cross-folder jumping (`Commands/`, `Handlers/`, `Validators/`, `DTOs/`) slows comprehension, colocate the feature's Request, Response DTO, `AbstractValidator<T>`, and Handler inside `Features/<FeatureName>/<UseCaseName>.cs` (while still keeping `Domain` entities in `*.Domain` and EF/external adapters in `*.Infrastructure`).

---

## 4. Tactical GoF Pattern Selection Matrix (Apply ONLY When Criteria Match)

Never introduce a GoF pattern speculatively. Verify the **Minimum Complexity Threshold** before applying:

| Pattern | Problem Signal (When to Apply) | Minimum Complexity Threshold | `.NET 11` / `Shared.Foundation` Implementation | Do NOT Apply When... |
|---|---|---|---|---|
| **Strategy** | Runtime selection among swappable pricing formulas, tax rules, or export formats | **`>= 2` distinct algorithms** exist today AND new variants are selected by tenant/config/input | Inject `IEnumerable<IPricingStrategy>` or keyed DI (`[FromKeyedServices]`) | Closed set of `2–3` simple expressions with no external dependencies (use a C# 15 `closed` record + exhaustive `switch` instead) |
| **Decorator** | Adding cross-cutting caching, telemetry, retry, or auditing around an interface without touching core logic | Cross-cutting concern applies to **`>= 2` operations** or needs isolation from domain rules | For MediatR requests, use `Shared.Foundation` `IPipelineBehavior<,>` (`CachingBehavior`, `LoggingBehavior`); for custom ports, wrap via DI decorator registration | A single method needs a 1-line log or metric, or `AddSharedFoundation` already provides the behavior |
| **Adapter** | Isolating a third-party SDK, legacy SOAP/REST payload, or external protocol behind a domain-owned contract | **`>= 1` external vendor SDK / wire schema** whose types would otherwise leak into `Application` | Define port interface in `Application`; implement adapter in `Infrastructure` translating vendor types to domain records/unions | Calling `Shared.Foundation`'s own `IExcelService`, `ICacheService`, or `IMessageBus` (already adapted) |
| **Chain of Responsibility** | Sequential request processing, validation, enrichment, or approval steps that can short-circuit | **`>= 3` ordered steps** that vary independently or can short-circuit early | Use MediatR `IPipelineBehavior<TRequest, TResponse>`, ASP.NET Core `IEndpointFilter`, or an ordered `IReadOnlyList<IApprovalRule>` | Fixed 2-step validation already handled by `FluentValidation` (`ValidationBehavior`) |
| **Factory / Builder** | Constructing an aggregate or request that requires multi-step invariant enforcement or complex defaults | **`>= 4` construction parameters** with cross-field invariants, or asynchronous precondition lookups | Static domain factory method (`Policy.CreateQuoted(...)` returning a C# 15 `union`) or fluent builder in tests | Simple entity/DTO construction satisfied by C# 15 `required` + `init` properties |
| **Observer / Domain Events** | Triggering decoupled in-process or cross-service side effects after an aggregate state transition | **`>= 1` secondary side effect** (audit trail, cache eviction, notification) belonging to a different aggregate/service | Raise domain record events on the aggregate or publish `IntegrationEvent` via `IMessageBus` (backed by Transactional Outbox) | Synchronous in-aggregate field updates that belong inside the same aggregate method |

---

## 5. Distributed Systems & Resilience Patterns

### 5.1 Transactional Outbox (Mandatory for Atomic DB State + Integration Events)
- **Rule:** Whenever a command handler mutates database state (`IUnitOfWork.SaveChangesAsync`) AND publishes an integration event (`IMessageBus.PublishAsync` / `SendAsync`), both operations MUST be atomic. Never publish directly to Azure Service Bus before or after `SaveChangesAsync` without an outbox—a crash or commit failure between the two calls causes ghost messages or lost events.
- **Implementation:** Configure the MassTransit EF Core Transactional Outbox (`AddEntityFrameworkOutbox<YourDbContext>` with `UseSqlServer()` and `UseBusOutbox()`) inside `Infrastructure` so `IMessageBus.PublishAsync` writes outbox rows within the active `IUnitOfWork` transaction (`TransactionBehavior`) and dispatches after commit.

### 5.2 Idempotency (Mandatory for Webhooks, Mutations & Consumers)
- **Commands & Mutation Endpoints:** Commands triggered by external webhooks, payment/financial submissions, or retryable API clients MUST implement `Shared.Foundation`'s `IIdempotentCommand` (`IdempotencyKey`, `IdempotencyExpiration`, and deterministic `IdempotencyFingerprint`) so `IdempotencyBehavior<,>` deduplicates replays via `IIdempotencyStore` before reaching `TransactionBehavior`.
- **Message Consumers:** MassTransit consumers (`IConsumer<TEvent>`) MUST be idempotent—either via the EF Core inbox (`AddEntityFrameworkOutbox` inbox table) or an explicit `AnyAsync` / unique-constraint check on `context.Message.EventId` via `IUnitOfWork` before applying state changes.

### 5.3 Outbound HTTP & gRPC Resilience (Timeouts, Exponential Backoff & Circuit Breakers)
- **Rule:** Every typed or named `HttpClient` and gRPC client registered in `Infrastructure` MUST configure a resilience pipeline combining:
  1. **Total Request Timeout** (e.g., `10–30s`) and **Attempt Timeout** (e.g., `3–5s`),
  2. **Exponential Backoff Retry with Jitter** (for transient `408`, `429`, `5xx`, and network failures; max `3` attempts), and
  3. **Circuit Breaker** (breaking on sustained failure ratio to prevent cascading thread/socket exhaustion).
- **Implementation:** Use `Microsoft.Extensions.Http.Resilience` (`AddStandardResilienceHandler()`) on `IHttpClientBuilder`. Never apply HTTP retry policies to non-idempotent POST endpoints unless an `Idempotency-Key` header is attached, and never wrap EF Core `IUnitOfWork` calls in a second custom retry loop when `UseSharedFoundationSqlServer` (`EnableRetryOnFailure`) is already active.

---

## 6. Anti-Patterns & Before/After Code Examples (`.NET 10 / C# 14` -> `.NET 11 / C# 15`)

### 6.1 CQRS Read Projection vs. Write Command + Transactional Outbox & Idempotency

```csharp
// BEFORE (.NET 10 / C# 14):
// - Anti-pattern 1: Query loads full tracked EF aggregate + navigation collections just to read 3 fields
// - Anti-pattern 2: Command saves to DB then publishes to Service Bus outside an outbox (dual-write race condition!)
// - Anti-pattern 3: No idempotency guard on retryable financial endorsement command
public sealed class LegacyEndorsementService(PricingDbContext db, IBus bus)
{
    public async Task<EndorsementSummaryDto?> GetSummaryAsync(int id, CancellationToken ct)
    {
        var entity = await db.Endorsements.Include(e => e.Lines).FirstOrDefaultAsync(e => e.Id == id, ct);
        return entity is null ? null : new EndorsementSummaryDto(entity.Id, entity.PolicyNumber, entity.Lines.Sum(l => l.DeltaPremium));
    }

    public async Task ApplyEndorsementAsync(ApplyEndorsementCommand cmd, CancellationToken ct)
    {
        var entity = await db.Endorsements.FirstAsync(e => e.Id == cmd.EndorsementId, ct);
        entity.Approve(cmd.ApprovedByUserId);
        await db.SaveChangesAsync(ct);
        // If process crashes or broker times out here, DB is committed but event is lost forever!
        await bus.Publish(new EndorsementApprovedEvent(entity.Id, entity.TotalDelta), ct);
    }
}

// AFTER (.NET 11 / C# 15 + SharedFoundation 4.0.1):
// - CQRS Query uses AsNoTracking() + SQL projection via IGenericRepository<T>.GetQueryable()
// - Command implements IIdempotentCommand (handled by IdempotencyBehavior)
// - State change + IMessageBus.PublishAsync execute atomically inside TransactionBehavior + EF Outbox
namespace Pricing.Application.Endorsements;

public sealed record GetEndorsementSummaryQuery(int EndorsementId) : IQuery<Result<EndorsementSummaryDto>>;

public sealed class GetEndorsementSummaryQueryHandler(IUnitOfWork unitOfWork)
    : IQueryHandler<GetEndorsementSummaryQuery, Result<EndorsementSummaryDto>>
{
    public async Task<Result<EndorsementSummaryDto>> Handle(
        GetEndorsementSummaryQuery request,
        CancellationToken cancellationToken)
    {
        var summary = await unitOfWork.Repository<Endorsement>()
            .GetQueryable()
            .AsNoTracking()
            .Where(e => e.Id == request.EndorsementId)
            .Select(e => new EndorsementSummaryDto(
                e.Id,
                e.PolicyNumber,
                e.Lines.Sum(l => l.DeltaPremium)))
            .FirstOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException($"Endorsement {request.EndorsementId} was not found.");

        return Result<EndorsementSummaryDto>.Success(summary);
    }
}

public sealed record ApproveEndorsementCommand(
    int EndorsementId,
    string IdempotencyKey,
    int ApprovedByUserId = 999)
    : ICommand<Result<EndorsementApprovedDto>>, IIdempotentCommand
{
    public TimeSpan? IdempotencyExpiration => TimeSpan.FromHours(24);
    public string? IdempotencyFingerprint => $"{EndorsementId}:{ApprovedByUserId}";
}

public sealed class ApproveEndorsementCommandHandler(
    IUnitOfWork unitOfWork,
    IMessageBus messageBus)
    : ICommandHandler<ApproveEndorsementCommand, Result<EndorsementApprovedDto>>
{
    public async Task<Result<EndorsementApprovedDto>> Handle(
        ApproveEndorsementCommand request,
        CancellationToken cancellationToken)
    {
        var repo = unitOfWork.Repository<Endorsement>();
        var endorsement = await repo.GetByIdAsync(request.EndorsementId, cancellationToken)
            ?? throw new NotFoundException($"Endorsement {request.EndorsementId} was not found.");

        endorsement.Approve(request.ApprovedByUserId);
        repo.Update(endorsement);

        // Persists entity + MassTransit EF Outbox message atomically within TransactionBehavior
        await messageBus.PublishAsync(
            new EndorsementApprovedIntegrationEvent(
                endorsement.Id,
                endorsement.TotalDeltaPremium,
                "underwriter.999@example.test"),
            cancellationToken);

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result<EndorsementApprovedDto>.Success(
            new EndorsementApprovedDto(endorsement.Id, endorsement.TotalDeltaPremium));
    }
}
```

### 6.2 Adapter + Outbound HTTP Resilience (`AddStandardResilienceHandler`)

```csharp
// BEFORE (.NET 10 / C# 14): Raw HttpClient without timeouts, jittered backoff, or circuit breaker; leaks vendor DTOs
public sealed class LegacySanctionsChecker(HttpClient httpClient)
{
    public async Task<VendorSanctionsWireResponse?> CheckAsync(string partyName) =>
        await httpClient.GetFromJsonAsync<VendorSanctionsWireResponse>($"https://sanctions.example.test/api/v1/check?name={partyName}");
}

// AFTER (.NET 11 / C# 15): Application port + Infrastructure adapter + StandardResilienceHandler
namespace Compliance.Infrastructure.Sanctions;

public static class SanctionsClientRegistration
{
    public static IServiceCollection AddSanctionsAdapter(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddHttpClient<ISanctionsScreeningPort, SanctionsScreeningAdapter>(client =>
            {
                client.BaseAddress = new Uri(configuration["SanctionsApi:BaseUrl"] ?? "https://sanctions.example.test");
            })
            .AddStandardResilienceHandler(options =>
            {
                options.AttemptTimeout.Timeout = TimeSpan.FromSeconds(4);
                options.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(15);
                options.Retry.MaxRetryAttempts = 3;
                options.Retry.UseJitter = true;
                options.CircuitBreaker.FailureRatio = 0.25;
                options.CircuitBreaker.SamplingDuration = TimeSpan.FromSeconds(30);
            });

        return services;
    }
}
```

---

## 7. Verification Checklist

- [ ] **Inward Dependency Flow:** `Domain` has zero infrastructure/framework package references; `Application` has zero references to `Infrastructure` or concrete `DbContext` types; `API` endpoints contain zero business logic.
- [ ] **CQRS Read/Write Separation:** Queries (`IQuery<T>`) use `.AsNoTracking()` and project directly to DTOs without mutating state; Commands (`ICommand<T>`) enforce aggregate invariants and commit once via `IUnitOfWork`.
- [ ] **Evidence-Based GoF Selection:** Every Strategy, Decorator, Adapter, Chain of Responsibility, Factory/Builder, or Domain Event usage meets the Section 4 minimum complexity threshold and does not duplicate `Shared.Foundation` `IGenericRepository<T>` or MediatR pipeline behaviors.
- [ ] **Transactional Outbox Wired:** Every handler that both mutates database state and publishes an integration event uses the transactional outbox within the unit of work—zero dual-write race conditions.
- [ ] **Idempotency Enforced:** Retryable/external mutation commands implement `IIdempotentCommand` (`IdempotencyKey` + `IdempotencyFingerprint`) and message consumers guard against duplicate `EventId` delivery.
- [ ] **Outbound Resilience Configured:** Every external `HttpClient` / gRPC client configures attempt timeout, total timeout, exponential backoff retry with jitter, and circuit breaker (`AddStandardResilienceHandler`).
