---
name: engineering-principles-guardrails
title: "SOLID & Engineering Principles Guardrails"
description: "Enforceable SOLID, YAGNI, DRY/WET (Rule of Three), KISS cognitive-complexity limits, Composition over Inheritance, and Law of Demeter guardrails for .NET 11 and C# 15. USE FOR: feature design, class/interface decomposition, code-smell remediation, and automated PR reviews enforcing SRP (<= 4 dependencies), OCP (strategy or union dispatch), LSP, ISP (<= 5-7 interface methods), DIP, YAGNI, Rule of Three deduplication, KISS (<= 2 nesting levels, <= 35-40 lines per method), and Law of Demeter. DO NOT USE FOR: splitting Shared.Foundation IGenericRepository<T> or IUnitOfWork contracts, abstracting single-use DTOs, refactoring EF Core migrations, or over-engineering test fixtures."
license: MIT
metadata:
  version: "1.0.0"
  target_framework: "net11.0"
  language_version: "15.0"
  pillar: "engineering-principles-guardrails"
  category: "dotnet"
  signal: "SOLID and software engineering guardrails: SRP (<= 4 constructor dependencies), OCP (Strategy or C# 15 union dispatch), LSP, ISP (<= 5-7 interface methods), DIP, YAGNI, DRY Rule of Three, KISS (<= 2 nesting depth, <= 40 LOC), Composition over Inheritance, Law of Demeter"
---

# SOLID & Core Software Engineering Principles Guardrails (`.NET 11` / `C# 15`)

Enforce measurable, non-vague software engineering principles (SOLID, YAGNI, DRY vs. WET, KISS, Composition over Inheritance, and Law of Demeter) during feature design, refactoring, and automated PR reviews.

> **Precedence & Companion Skills:**
> - **Mandatory `Shared.Foundation` Override ([shared-foundation-governance](../shared-foundation-governance/SKILL.md) §1.3 & §3):** Never apply ISP or YAGNI to split or replace `SharedFoundation` (`Shared.Foundation`) v4.0.1 canonical abstractions (`IUnitOfWork`, `IGenericRepository<T>`, `IRawSqlExecutor`, `IMessageBus`, `ICacheService`, `ISpatialService`), and never invent custom per-entity `IOrderRepository` interfaces when `_unitOfWork.Repository<T>()` satisfies the persistence need.
> - Cross-reference [design-and-architecture-patterns](../design-and-architecture-patterns/SKILL.md) (for Strategy, Decorator, CQRS, and Clean Architecture boundaries), [csharp-15-modern-idioms](../csharp-15-modern-idioms/SKILL.md) (for `union`, `closed`, and labeled `break`/`continue`), and [csharp-refactoring](../../plugins/dotnet/skills/csharp-refactoring/SKILL.md).

---

## 1. Positive Triggers (When to Load This Skill)

Load and enforce this skill when the task involves:
- Designing or reviewing domain services, MediatR command/query handlers, application orchestrators, or service interfaces.
- Auditing PRs for God classes, constructor over-injection, deep `if/else` nesting, type-code `switch` chains, or leaky infrastructure dependencies.
- Deciding whether to extract a shared helper/abstraction (DRY vs. WET) or keep bounded-context DTOs decoupled.
- Refactoring deep inheritance trees or train-wreck property navigation chains (`a.B.C.D.Execute()`).

## 2. Negative Triggers (Do NOT Trigger When...)

Do **NOT** trigger or apply these rules to:
- Data-only records, request/response DTOs, EF Core entity configuration files (`IEntityTypeConfiguration<T>`), or EF migrations (`Migrations/*.cs`).
- `Shared.Foundation` framework interfaces (`IGenericRepository<T>`, `IUnitOfWork`, `ICacheService`)—do not flag `IGenericRepository<T>` for having `> 7` methods; it is the standardized building-block contract.
- Fluent builder APIs (`HttpClientBuilder`, `RouteGroupBuilder`, `ModelBuilder`, `IQueryable<T>` LINQ pipelines) when checking the Law of Demeter.
- Test arrange helpers or parameterized test data fixtures where flat readability outweighs production abstraction rules.

---

## 3. Enforceable Rules & Measurable Code-Smell Thresholds

| Principle | Measurable Threshold / Trigger | Mandatory Remediation |
|---|---|---|
| **SRP (Single Responsibility)** | Constructor injects **`> 4` dependencies**, OR a single class mixes domain calculations + workflow orchestration + direct I/O | Extract pure domain calculation logic into a stateless domain service/value object, or group cohesive collaborators behind a focused facade/port |
| **OCP (Open/Closed)** | `if/else` or `switch` chain branching on **`>= 3` type codes / enum discriminators** that grows when new business variants are added | Replace with a C# 15 `union` / `closed` hierarchy with exhaustive `switch` (`CS8509`) for closed internal sets, or an injected `IStrategy` interface for open plugin sets |
| **LSP (Liskov Substitution)** | Any subtype method throws `NotImplementedException` or `NotSupportedException` (`> 0` occurrences), or tightens input preconditions | Split the base contract into role-specific interfaces (ISP) so subtypes only implement operations they genuinely support |
| **ISP (Interface Segregation)** | Custom application/domain interface declares **`> 5` methods** (soft review warning) or **`> 7` methods** (hard split requirement), or any implementation leaves a method body empty/no-op | Split into role-specific read/write or capability interfaces (excluding canonical `Shared.Foundation` `IGenericRepository<T>` / `IUnitOfWork`) |
| **DIP (Dependency Inversion)** | `Domain` or `Application` project references or injects concrete infrastructure types (`DbContext`, `SqlConnection`, `HttpClient`, `ServiceBusClient`, `ConnectionMultiplexer`, file-system `File.*`) | Depend strictly on `Shared.Foundation` ports (`IUnitOfWork`, `IMessageBus`, `ICacheService`, `IExcelService`) or domain/application interfaces implemented in `Infrastructure` |
| **YAGNI** | Interface with only **`1` production implementation** (and no test seam / architectural port role), speculative generic type parameters (`TContext`, `TMeta` with 1 concrete arg), or dead feature flags | Delete the speculative interface/type parameter and bind the concrete internal helper directly until a second implementation or cross-layer port is required |
| **DRY vs. WET (Rule of Three)** | Domain invariant / validation / formula duplicated **`>= 2` times** (violates Single Source of Truth) vs. structural DTO/mapping similarity across `< 3` bounded contexts | Deduplicate business rules immediately on the **2nd** occurrence into a domain method/validator; keep structural DTOs separate until a **3rd** repetition proves a stable shared abstraction |
| **KISS & Cognitive Complexity** | Method control-flow nesting depth **`> 2` levels** OR executable method body **`> 35–40` lines of logic** | Flatten with guard clauses (early `return`), C# 15 pattern matching, and labeled `break`/`continue`; extract named private helper methods |
| **Composition over Inheritance & Law of Demeter** | Class inheritance depth **`> 2` levels** (beyond `BaseEntity`/`AuditableEntity`) OR chained navigation across **`>= 3` distinct object boundaries** (`order.Customer.Account.BillingProfile.Debit()`) | Replace inheritance with record/interface composition and expose a behavioral method on the immediate collaborator (`order.DebitCustomerAccount()`) |

---

## 4. Anti-Patterns & Before/After Code Examples (`.NET 10 / C# 14` -> `.NET 11 / C# 15`)

### 4.1 SRP, DIP, KISS & Guard Clauses (Decomposing a 7-Dependency God Service)

```csharp
// BEFORE (.NET 10 / C# 14): Violates SRP (6 dependencies), DIP (direct DbContext + HttpClient),
// KISS (4 levels of nesting), and Law of Demeter (submission.Broker.Agency.Contact.Email)
public sealed class LegacyQuoteSubmissionService(
    PricingDbContext dbContext,
    HttpClient httpClient,
    IConfiguration config,
    ILogger<LegacyQuoteSubmissionService> logger,
    IMemoryCache cache,
    SmtpClient smtpClient)
{
    public async Task<bool> SubmitAsync(int submissionId, CancellationToken ct)
    {
        var submission = await dbContext.Submissions
            .Include(s => s.Broker).ThenInclude(b => b.Agency).ThenInclude(a => a.Contact)
            .FirstOrDefaultAsync(s => s.Id == submissionId, ct);
        if (submission != null)
        {
            if (submission.Status == "Draft")
            {
                if (submission.TotalExposure > 0)
                {
                    if (!string.IsNullOrEmpty(submission.Broker.Agency.Contact.Email))
                    {
                        decimal rate = submission.LineOfBusiness == "Property" ? 0.042m
                            : submission.LineOfBusiness == "Casualty" ? 0.031m : 0.015m;
                        submission.CalculatedPremium = decimal.Round(submission.TotalExposure * rate, 2);
                        submission.Status = "Submitted";
                        await dbContext.SaveChangesAsync(ct);
                        await httpClient.PostAsJsonAsync(config["WebhookUrl"]!, new { submission.Id }, ct);
                        return true;
                    }
                }
            }
        }
        return false;
    }
}

// AFTER (.NET 11 / C# 15 + SharedFoundation 4.0.1):
// - SRP: Pure domain calculation separated from handler orchestration (3 constructor dependencies <= 4 limit)
// - DIP: Uses IUnitOfWork + IMessageBus ports (zero DbContext or HttpClient in Application)
// - KISS: Flat guard clauses (<= 1 nesting level, < 30 lines)
// - Law of Demeter: submission.GetBrokerNotificationEmail() encapsulates navigation
namespace Pricing.Application.Submissions;

public closed record LineOfBusinessRate
{
    public sealed record Property : LineOfBusinessRate;
    public sealed record Casualty : LineOfBusinessRate;
    public sealed record Specialty : LineOfBusinessRate;
}

public static class PremiumCalculator
{
    // OCP + DRY: Single source of truth for rate calculation with exhaustive C# 15 switch
    public static decimal Calculate(decimal totalExposure, LineOfBusinessRate lob)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(totalExposure);
        decimal factor = lob switch
        {
            LineOfBusinessRate.Property => 0.042m,
            LineOfBusinessRate.Casualty => 0.031m,
            LineOfBusinessRate.Specialty => 0.015m
        };
        return decimal.Round(totalExposure * factor, 2, MidpointRounding.ToEven);
    }
}

public sealed class SubmitQuoteCommandHandler(
    IUnitOfWork unitOfWork,
    IMessageBus messageBus)
    : ICommandHandler<SubmitQuoteCommand, Result<QuoteSubmittedDto>>
{
    public async Task<Result<QuoteSubmittedDto>> Handle(SubmitQuoteCommand request, CancellationToken ct)
    {
        var repo = unitOfWork.Repository<QuoteSubmission>();
        var submission = await repo.GetByIdAsync(request.SubmissionId, ct)
            ?? throw new NotFoundException($"Submission {request.SubmissionId} was not found.");

        if (!submission.CanSubmit(out string? rejectionReason))
        {
            throw new BusinessRuleException(rejectionReason);
        }

        decimal premium = PremiumCalculator.Calculate(submission.TotalExposure, submission.GetLineOfBusinessRate());
        submission.MarkSubmitted(premium, submittedByUserId: 999);

        repo.Update(submission);
        await unitOfWork.SaveChangesAsync(ct);

        await messageBus.PublishAsync(
            new QuoteSubmittedIntegrationEvent(
                submission.Id,
                submission.GetBrokerNotificationEmail() ?? "broker.999@example.test",
                premium),
            ct);

        return Result<QuoteSubmittedDto>.Success(new QuoteSubmittedDto(submission.Id, premium));
    }
}
```

### 4.2 LSP & ISP: Splitting Fat Interfaces to Eliminate `NotSupportedException`

```csharp
// BEFORE (.NET 10 / C# 14): Fat 6-method interface forces read-only archive adapter to throw NotSupportedException (LSP violation)
public interface IDocumentStorageService
{
    Task<Stream> OpenReadAsync(string key, CancellationToken ct);
    Task<bool> ExistsAsync(string key, CancellationToken ct);
    Task UploadAsync(string key, Stream content, CancellationToken ct);
    Task DeleteAsync(string key, CancellationToken ct);
    Task<Uri> GenerateSasUriAsync(string key, TimeSpan ttl, CancellationToken ct);
    Task RotateEncryptionKeyAsync(CancellationToken ct);
}

public sealed class ColdArchiveStorageAdapter : IDocumentStorageService
{
    public Task<Stream> OpenReadAsync(string key, CancellationToken ct) => /* ... */ Task.FromResult<Stream>(Stream.Null);
    public Task<bool> ExistsAsync(string key, CancellationToken ct) => Task.FromResult(true);
    public Task UploadAsync(string key, Stream content, CancellationToken ct) => throw new NotSupportedException("Archive is read-only.");
    public Task DeleteAsync(string key, CancellationToken ct) => throw new NotSupportedException("Archive is immutable.");
    public Task<Uri> GenerateSasUriAsync(string key, TimeSpan ttl, CancellationToken ct) => throw new NotSupportedException();
    public Task RotateEncryptionKeyAsync(CancellationToken ct) => throw new NotSupportedException();
}

// AFTER (.NET 11 / C# 15): Role-segregated interfaces (<= 3 methods each) with full LSP compliance
namespace Documents.Application.Ports;

public interface IDocumentReader
{
    Task<Stream> OpenReadAsync(string key, CancellationToken cancellationToken = default);
    Task<bool> ExistsAsync(string key, CancellationToken cancellationToken = default);
}

public interface IDocumentWriter
{
    Task UploadAsync(string key, Stream content, CancellationToken cancellationToken = default);
    Task DeleteAsync(string key, CancellationToken cancellationToken = default);
}

public sealed class ColdArchiveDocumentReader : IDocumentReader
{
    public Task<Stream> OpenReadAsync(string key, CancellationToken cancellationToken = default) =>
        Task.FromResult<Stream>(Stream.Null);

    public Task<bool> ExistsAsync(string key, CancellationToken cancellationToken = default) =>
        Task.FromResult(!string.IsNullOrWhiteSpace(key));
}
```

---

## 5. Verification Checklist

- [ ] **SRP Threshold (`<= 4` Dependencies):** Every new or refactored service/handler injects `<= 4` constructor dependencies and separates pure domain math/invariants from I/O orchestration.
- [ ] **OCP Exhaustiveness:** Type-code `if/else` or `switch` chains (`>= 3` branches) are replaced with exhaustive C# 15 `union` / `closed` switches (`CS8509`) or polymorphic `IStrategy` implementations.
- [ ] **LSP Integrity:** Zero subtype methods throw `NotImplementedException` or `NotSupportedException`.
- [ ] **ISP Sizing (`<= 5–7` Methods):** Custom application ports contain `<= 5` cohesive methods (`<= 7` hard maximum) with zero empty/no-op method implementations, while preserving `Shared.Foundation` `IGenericRepository<T>` and `IUnitOfWork` intact.
- [ ] **DIP Boundary Purity:** `Domain` and `Application` layers contain zero direct references to `DbContext`, `HttpClient`, or vendor SDK clients.
- [ ] **YAGNI & Rule of Three:** Zero single-implementation wrapper interfaces without an architectural port or test-seam purpose; domain rules are deduplicated immediately while DTOs across `< 3` bounded contexts remain decoupled.
- [ ] **KISS & Law of Demeter:** Method nesting depth is `<= 2`, method bodies are `<= 40` lines of logic, and zero object-traversal chains cross `>= 3` domain boundaries.
