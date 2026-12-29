---
name: dotnet-csharp15-enterprise-governance
title: ".NET 11 & C# 15 Enterprise Governance"
description: "Enterprise .NET 11 and C# 15 coding standards, language features, runtime guardrails, and Clean Architecture rules. USE FOR: generating, refactoring, or reviewing .NET 11 (net11.0) and C# 15 code with union types, closed hierarchies, collection expression arguments, extension indexers, labeled break/continue, non-virtual static interface members, C# 14 to C# 15 breaking changes, Enumerable.FullJoin, ReadOnlyMemoryStream/WritableMemoryStream, ZstandardStream, IAsyncStartupValidator, CQRS, EF Core 11, Repository Pattern, and Unit of Work. DO NOT USE FOR: legacy .NET Framework-only maintenance or non-.NET workloads."
license: MIT
metadata:
  version: "2.1.0"
  target_framework: "net11.0"
  language_version: "15.0"
  pillar: "csharp15-dotnet11-core"
  category: "dotnet"
  signal: ".NET 11 + C# 15 enterprise code generation or review: union types, closed hierarchies, [with(...)], extension indexers, labeled break/continue, non-virtual static interface members, C# 14->15 breaking changes, FullJoin, memory streams, ZstandardStream, IAsyncStartupValidator, ASP.NET Core Web API, CQRS, EF Core 11, Repository Pattern, Unit of Work, AutoMapper"
---

# .NET 11 & C# 15 Enterprise Engineering Governance

You are generating, refactoring, and reviewing enterprise C# code targeting **.NET 11 (`net11.0`)** and **C# 15**. Every class, endpoint, handler, query, validator, and persistence adapter MUST adhere to the rules in this specification. For the complete C# 15 language reference, decision matrix, and breaking-changes checklist, see [C# 15 Engineering Reference](../csharp-15-modern-idioms/references/c_15_language_features_skill.md).

---

## 1. Pre-Edit Verification Checklist

Before modifying or generating code in a `.NET` project under full governance (`Yes`), verify these project prerequisites:

1. **SDK & Target Framework Alignment**:
   - Inspect `global.json`, `Directory.Build.props`, and the target `.csproj`.
   - When CLI execution is approved, verify that a `.NET 11` SDK (`11.0.*`) is installed via `dotnet --list-sdks`; if the `.NET 11` SDK is missing on the local machine or VM, offer to run [AgentGovernance/tools/Setup-DotNetEnvironment.ps1](../../tools/Setup-DotNetEnvironment.ps1) (`powershell -NoProfile -File <AgentGovernance>/tools/Setup-DotNetEnvironment.ps1 -SdkInstallerSha256 <approved-script-sha256>`) and re-verify before building or migrating.
   - Confirm `<TargetFramework>net11.0</TargetFramework>` (or `<TargetFrameworks>` including `net11.0`) and default C# 15 language selection (`<LangVersion>15.0</LangVersion>` or implicit `net11.0` default).
   - Never enable `<LangVersion>preview</LangVersion>` or preview memory-safety switches (`<Features>updated-memory-safety-rules</Features>`) in production application projects unless explicitly requested.
   - If the target project currently targets `net10.0` or earlier, do **not** silently retarget it; report the current TFM and ask whether to run a migration or keep edits compatible with the declared TFM.
2. **Compiler & Analyzer Strictness**:
   - Ensure `<Nullable>enable</Nullable>`, `<ImplicitUsings>enable</ImplicitUsings>`, `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`, and `<AnalysisLevel>latest-all</AnalysisLevel>` are active in `Directory.Build.props` or the project file.
3. **Stable GA NuGet Dependencies & Vulnerability Check**:
   - Inspect `Directory.Packages.props` and `.csproj` `<PackageReference>` items to verify all packages use stable General Availability (GA) versions with **zero** unapproved `-preview`, `-rc`, `-alpha`, or `-beta` suffixes.
   - Run `dotnet list package --vulnerable --include-transitive` and `dotnet list package --outdated` (when CLI execution is approved) to verify there are no known CVEs or stale preview dependencies.

---

## 2. C# 15 & .NET 11 Language and Runtime Standards (Before .NET 10 -> After .NET 11 / C# 15)

### 2.1 Union Types for Outcomes & Domain Errors (`public union ...`)
* **MUST** use C# 15 `union` types to model discriminated outcomes (CQRS command/query results, validation errors, domain failures) instead of throwing exceptions for expected control flow or using loosely typed wrapper classes.
* **MUST** handle all union cases exhaustively in `switch` expressions without a wildcard (`_`) catch-all arm so the compiler (`CS8509`) enforces updates whenever a case is added.
* **SHOULD** use `[JsonUnion(TypeClassifier = typeof(JsonUnionTypeStructuralClassifier))]` when serializing/deserializing multi-object C# 15 unions across JSON boundaries in .NET 11, or subclass `JsonTypeClassifierFactory` for ambiguous non-object token kinds (e.g., `Guid` vs. `string`).
* **MUST** prefer a custom `[Union]` `readonly struct` implementing `IUnion` with `HasValue` + `TryGetValue` (or nested `IUnionMembers`) on hot allocation-free paths storing value types, because shorthand `union` declarations box value-type cases into `object?`.

```csharp
// BEFORE (.NET 10 / C# 14): Boilerplate result wrapper with runtime state flags
public sealed class LegacyCommandResult<T>
{
    public bool IsSuccess { get; init; }
    public T? Value { get; init; }
    public string? ErrorCode { get; init; }
    public IReadOnlyList<string> Errors { get; init; } = [];
}

// AFTER (.NET 11 / C# 15): Compiler-enforced union type with exhaustive matching
public sealed record ValidationFailure(string PropertyName, string ErrorMessage);
public sealed record ValidationError(IReadOnlyList<ValidationFailure> Failures);
public sealed record NotFoundError(string EntityName, object Key);
public sealed record ConflictError(string Reason);

public union CommandResult<TValue>(
    TValue,
    ValidationError,
    NotFoundError,
    ConflictError);

public static string DescribeOutcome(CommandResult<Guid> result) => result switch
{
    Guid id => $"Created:{id}",
    ValidationError v => $"Invalid:{v.Failures.Count}",
    NotFoundError nf => $"Missing:{nf.EntityName}:{nf.Key}",
    ConflictError c => $"Conflict:{c.Reason}"
};
```

### 2.2 Closed Hierarchies for Domain States & Events (`closed class` / `closed record`)
* **MUST** apply the C# 15 `closed` modifier to base domain state types and assembly-scoped event hierarchies so direct derivation outside the declaring assembly is forbidden and pattern matching is exhaustive at compile time.
* **MUST** mark any non-sealed intermediate derived type as `closed` or `sealed` because `closed` is not transitive by default.
* **SHOULD** apply `[JsonPolymorphic(InferClosedTypePolymorphism = true)]` in .NET 11 so `System.Text.Json` infers closed derived types without repetitive `[JsonDerivedType]` attributes.

```csharp
// BEFORE (.NET 10 / C# 14): Abstract record with private constructor and manual JsonDerivedType list
[JsonPolymorphic]
[JsonDerivedType(typeof(DraftOrder), "draft")]
[JsonDerivedType(typeof(SubmittedOrder), "submitted")]
[JsonDerivedType(typeof(FulfilledOrder), "fulfilled")]
public abstract record LegacyOrderStatus
{
    private LegacyOrderStatus() { }
    public sealed record DraftOrder : LegacyOrderStatus;
    public sealed record SubmittedOrder(DateTimeOffset SubmittedAtUtc) : LegacyOrderStatus;
    public sealed record FulfilledOrder(string TrackingNumber) : LegacyOrderStatus;
}

// AFTER (.NET 11 / C# 15): Closed hierarchy with inferred polymorphism and no wildcard arm
[JsonPolymorphic(InferClosedTypePolymorphism = true)]
public closed record OrderStatus;
public sealed record DraftOrder : OrderStatus;
public sealed record SubmittedOrder(DateTimeOffset SubmittedAtUtc) : OrderStatus;
public sealed record FulfilledOrder(string TrackingNumber) : OrderStatus;
public sealed record CancelledOrder(string Reason) : OrderStatus;

public static bool CanCancel(OrderStatus status) => status switch
{
    DraftOrder => true,
    SubmittedOrder => true,
    FulfilledOrder => false,
    CancelledOrder => false
};
```

### 2.3 Collection Expressions with Constructor Arguments (`[with(...)]`)
* **MUST** u`with(...)` is **not** supported for `T[]`, `Span<T>`, or `ReadOnlySpan<T>`, disallows `dynamic` arguments, and does not participate in target-type overload resolution or generic type inference (`CS0411`). Iterals to pre-allocate collection capacity or supply comparers without falling back to constructor calls.
* **NOTE**: In C# 15, `with(...)` inside a collection expression is parsed as constructor arguments; if calling a method literally named `with`, escape it as `@with(...)`.

```csharp
// BEFORE (.NET 10 / C# 14): Separate constructor + AddRange or comparer constructor
var items = new List<OrderItemDto>(entities.Count);
foreach (var entity in entities)
{
    items.Add(MapItem(entity));
}
var normalizedTags = new HashSet<string>(rawTags, StringComparer.OrdinalIgnoreCase);

// AFTER (.NET 11 / C# 15): Collection expressions with inline capacity and comparer arguments
List<OrderItemDto> items = [with(capacity: entities.Count), .. entities.Select(MapItem)];
HashSet<string> normalizedTags = [with(StringComparer.OrdinalIgnoreCase), .. rawTags];
Dictionary<string, OrderItemDto> bySku = [with(capacity: items.Count, comparer: StringComparer.OrdinalIgnoreCase)];
```

### 2.4 Extension Indexers & Extension Blocks (`extension(...)`)
* **SHOULD** group domain or collection helpers inside C# `extension(...)` blocks and declare C# 15 extension indexers when indexed lookup semantics improve readability on receiver types that do not already expose an identical indexer signature.
* **MUST NOT** declare an extension indexer with the same parameter types as an existing instance indexer on the receiver (such as `IHeaderDictionary[string]`), because instance members always shadow extension members.

```csharp
// BEFORE (.NET 10 / C# 14): Extension method required for typed key lookup on ClaimsPrincipal
public static class LegacyPrincipalExtensions
{
    public static string? FindFirstValue(this ClaimsPrincipal principal, ClaimTypeKey key) =>
        principal.FindFirst(key.Uri)?.Value;
}

// AFTER (.NET 11 / C# 15): Named receiver extension block with strongly typed extension indexer
public readonly record struct ClaimTypeKey(string Uri);

public static class ClaimsPrincipalIndexers
{
    extension(ClaimsPrincipal principal)
    {
        public string? this[ClaimTypeKey key] =>
            principal.FindFirst(key.Uri)?.Value;
    }
}
```

### 2.5 Labeled `break` and `continue` (`IDE0410`)
* **MUST** use C# 15 labeled `break` and `continue` when exiting or advancing an enclosing loop or `switch` statement from a nested loop, eliminating mutable boolean sentinel flags and `goto` statements (`IDE0410`).

```csharp
// BEFORE (.NET 10 / C# 14): Mutable boolean flags to coordinate outer loop control flow
bool abortProcessing = false;
foreach (var batch in orderBatches)
{
    bool skipBatch = false;
    foreach (var line in batch.Lines)
    {
        if (line.IsCorrupted)
        {
            abortProcessing = true;
            break;
        }
        if (line.RequiresManualHold)
        {
            FlagBatchForReview(batch.Id);
            skipBatch = true;
            break;
        }
    }
    if (abortProcessing) break;
    if (skipBatch) continue;
    ProcessBatch(batch);
}

// AFTER (.NET 11 / C# 15): Direct labeled continue and labeled break on the outer loop
batchLoop:
foreach (var batch in orderBatches)
{
    foreach (var line in batch.Lines)
    {
        if (line.IsCorrupted)
        {
            break batchLoop;
        }
        if (line.RequiresManualHold)
        {
            FlagBatchForReview(batch.Id);
            continue batchLoop;
        }
    }
    ProcessBatch(batch);
}
```

### 2.6 LINQ `Enumerable.FullJoin` (and Tuple-Returning `LeftJoin` / `RightJoin`)
* **MUST** use `.NET 11` `Enumerable.FullJoin` (or `Queryable.FullJoin` / `AsyncEnumerable.FullJoin`) when reconciling two sequences where unmatched items on either side must be preserved, rather than hand-rolling two-pass `GroupJoin` + anti-join pipelines.

```csharp
// BEFORE (.NET 10 / C# 14): Multi-pass GroupJoin + SelectMany + anti-join reconciliation
var leftMatches = invoices.GroupJoin(
    payments,
    inv => inv.InvoiceNumber,
    pay => pay.InvoiceNumber,
    (inv, matchingPayments) => new { inv, matchingPayments })
    .SelectMany(
        x => x.matchingPayments.DefaultIfEmpty(),
        (x, pay) => (Invoice: (InvoiceRecord?)x.inv, Payment: pay));

var matchedKeys = invoices.Select(i => i.InvoiceNumber).ToHashSet(StringComparer.OrdinalIgnoreCase);
var rightOrphans = payments
    .Where(p => !matchedKeys.Contains(p.InvoiceNumber))
    .Select(p => (Invoice: (InvoiceRecord?)null, Payment: (PaymentRecord?)p));

var reconciled = leftMatches.Concat(rightOrphans).ToList();

// AFTER (.NET 11 / C# 15): Built-in Enumerable.FullJoin with comparer support
var reconciled = invoices.FullJoin(
    payments,
    inv => inv.InvoiceNumber,
    pay => pay.InvoiceNumber,
    (inv, pay) => new ReconciliationRow(inv?.InvoiceNumber ?? pay!.InvoiceNumber, inv?.Amount, pay?.Amount),
    StringComparer.OrdinalIgnoreCase).ToList();
```

### 2.7 Zero-Copy In-Memory Stream Adapters (`ReadOnlyMemoryStream`, `WritableMemoryStream`, `ReadOnlySequenceStream`, `StringStream`)
* **MUST** use `.NET 11` `ReadOnlyMemoryStream`, `WritableMemoryStream`, `ReadOnlySequenceStream`, and `StringStream` (`System.IO`) when adapting `ReadOnlyMemory<byte>`, fixed `Memory<byte>`, `ReadOnlySequence<byte>`, or `string` to APIs expecting a `Stream`, avoiding intermediate `byte[]` copies (`ToArray()` / `Encoding.UTF8.GetBytes()`).
* **NOTE**: These adapters eliminate buffer copying; the `Stream` wrapper instance itself is a small managed object allocation.

```csharp
// BEFORE (.NET 10 / C# 14): Copies ReadOnlyMemory<byte> or string into a new heap byte[]
public static async Task SendPayloadLegacyAsync(HttpClient client, Uri uri, ReadOnlyMemory<byte> payload, CancellationToken ct)
{
    byte[] copied = payload.ToArray();
    using var stream = new MemoryStream(copied, writable: false);
    using var response = await client.PostAsync(uri, new StreamContent(stream), ct);
    response.EnsureSuccessStatusCode();
}

// AFTER (.NET 11 / C# 15): Wraps ReadOnlyMemory<byte> and writable Memory<byte> without copying buffers
public static async Task<int> ExchangePayloadAsync(
    HttpClient client,
    Uri uri,
    ReadOnlyMemory<byte> requestPayload,
    Memory<byte> responseBuffer,
    CancellationToken ct)
{
    using var requestStream = new ReadOnlyMemoryStream(requestPayload);
    using var response = await client.PostAsync(uri, new StreamContent(requestStream), ct);
    response.EnsureSuccessStatusCode();

    using var destinationStream = new WritableMemoryStream(responseBuffer);
    await response.Content.CopyToAsync(destinationStream, ct);
    return (int)destinationStream.Position;
}
```

### 2.8 Native Zstandard Compression (`ZstandardStream` & `ZstandardEncoder`)
* **SHOULD** use `.NET 11` `System.IO.Compression.ZstandardStream`, `ZstandardEncoder`/`ZstandardDecoder`, and `System.Net.Http.ZstandardCompressedContent` for high-throughput payload compression without external native wrapper packages.

```csharp
// BEFORE (.NET 10 / C# 14): External NuGet wrapper or slower GZipStream
using var output = new MemoryStream();
await using (var gzip = new GZipStream(output, CompressionLevel.Optimal, leaveOpen: true))
{
    await gzip.WriteAsync(payload, ct);
}

// AFTER (.NET 11 / C# 15): Built-in ZstandardStream or zero-stream ZstandardEncoder over spans
public static async ValueTask<int> CompressZstdAsync(
    ReadOnlyMemory<byte> input,
    Memory<byte> destination,
    CancellationToken ct)
{
    using var outputStream = new WritableMemoryStream(destination);
    await using (var zstd = new ZstandardStream(outputStream, CompressionMode.Compress, leaveOpen: true))
    {
        await zstd.WriteAsync(input, ct);
    }
    return (int)outputStream.Position;
}
```

### 2.9 Asynchronous Startup & DataAnnotations Validation (`IAsyncStartupValidator`, `AsyncValidationAttribute`)
* **MUST** implement `IAsyncStartupValidator` or `IAsyncValidateOptions<TOptions>` instead of the obsolete `IStartupValidator` when startup configuration checks require async I/O.
* **MUST** use `AsyncValidationAttribute.IsValidAsync` or `IAsyncValidatableObject.ValidateAsync` instead of blocking inside synchronous `ValidationAttribute.IsValid`.

```csharp
// BEFORE (.NET 10 / C# 14): Obsolete synchronous IStartupValidator or sync-over-async validation
public sealed class LegacyEndpointOptionsValidator : IValidateOptions<EndpointOptions>
{
    public ValidateOptionsResult Validate(string? name, EndpointOptions options) =>
        Uri.IsWellFormedUriString(options.BaseUrl, UriKind.Absolute)
            ? ValidateOptionsResult.Success
            : ValidateOptionsResult.Fail("Invalid BaseUrl.");
}

// AFTER (.NET 11 / C# 15): Non-blocking IAsyncValidateOptions<TOptions> + AsyncValidationAttribute
public sealed class EndpointOptionsValidator(IHttpClientFactory httpClientFactory)
    : IAsyncValidateOptions<EndpointOptions>
{
    public async Task<ValidateOptionsResult> ValidateAsync(
        string? name,
        EndpointOptions options,
        CancellationToken cancellationToken = default)
    {
        if (!Uri.TryCreate(options.BaseUrl, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps)
        {
            return ValidateOptionsResult.Fail("BaseUrl must be an absolute HTTPS URI.");
        }

        using var client = httpClientFactory.CreateClient("StartupProbe");
        using var response = await client.GetAsync(new Uri(uri, "/healthz"), cancellationToken);
        return response.IsSuccessStatusCode
            ? ValidateOptionsResult.Success
            : ValidateOptionsResult.Fail($"Endpoint '{uri}' failed startup health probe.");
    }
}
```

### 2.10 Non-Virtual Static Interface Members on Older Runtimes
* **MAY** use non-virtual `static` helper members declared inside an `interface` (e.g., `public static decimal RoundAmount(...) => ...`) even when multi-targeting older runtimes without Default Interface Implementation (DIM) support.
* **NOTE**: Instance default implementations, `static abstract` / `static virtual` members, and `protected` interface modifiers still require DIM-capable runtimes.

---

## 3. Robustness & Safety Guardrails

1. **Exhaustive Pattern Matching & Default Struct Union Safety**:
   - Never add `_ =>` catch-all arms on `union` or `closed` hierarchy switches; let compiler diagnostic `CS8509` fail the build when a case is missing.
   - If a `union` is declared as a value type (`public record struct` union), guard against `default` uninitialized state (`unionValue.Value is null`) at deserialization boundaries.
2. **Strict Nullability Enforcement**:
   - Keep `<Nullable>enable</Nullable>` active across all projects.
   - Never suppress nullability warnings with the null-forgiving operator (`!`) in domain or application logic; use pattern matching (`is { } value`), `ArgumentNullException.ThrowIfNull`, or `[NotNullWhen(true)]`.
3. **`.NET 11` Numeric Precision & Breaking-Change Safeguards**:
   - **Single-Rounding `double`/`float` <-> `decimal` and `BigInteger` Conversions**: In .NET 11, conversions between `decimal` (or `BigInteger`) and binary floating-point types round the exact source value once to the nearest representable target value (`(decimal)1.23d` preserves the exact binary floating-point value instead of yielding `1.23m`, with no compatibility switch).
     - **MUST** use `decimal` (`1.23m`) for currency, rates, and financial quantities—never convert `double` literals to `decimal`.
     - When ingesting external `double` values into a `decimal` domain model, apply explicit rounding (`decimal.Round((decimal)rawDouble, 6, MidpointRounding.ToEven)`) or parse from raw UTF-8/text directly into `decimal`.
     - When IEEE 754-2019 decimal floating-point semantics (including `NaN`/`Infinity` and accurate transcendental math) are required, use `.NET 11` `System.Numerics.Decimal64` or `Decimal128`.
   - **Other Mandatory .NET 11 Breaking-Change Checks**:
     - C# 14 → C# 15 compiler breaking changes: Escape types named `closed`/`union` as `@closed`/`@union`, escape methods named `with(...)` at the start of `[...]` as `[@with(...), ...]`, verify minimal TFMs supply `System.Runtime.InteropServices.InAttribute` (`CS0518`), and check for `safe` type-name collisions if opting into preview memory safety rules.
     - `BackgroundService.ExecuteAsync`: Unhandled exceptions always terminate the host in .NET 11; wrap recurring worker loops in structured `try`/`catch (Exception ex) when (ex is not OperationCanceledException)` blocks.
     - `DeflateStream` and `GZipStream`: Empty payloads now emit valid format headers and footers; never check `compressedBytes.Length == 0` to detect empty input.
     - `ZipArchive`: Reads validate CRC32 checksums and throw `InvalidDataException` on corrupted entries.
     - C# 15 `Span<T>` collection expressions: Safe-context is now `declaration-block`; do not assign a stack-backed `[...]` span expression to an outer-scope `Span<T>` variable.
4. **CancellationToken Propagation**:
   - Every async method (`Endpoint`, `CommandHandler`, `QueryHandler`, `Repository`, `IUnitOfWork`, `IAsyncValidatableObject`) MUST accept `CancellationToken cancellationToken = default` as its last parameter and pass it to every awaited call.
5. **Thread-Safety & Concurrency Discipline**:
   - `DbContext`, repositories, and `IUnitOfWork` are strictly **Scoped** and NOT thread-safe; never share a scoped instance across `Task.WhenAll` or `Parallel.ForEachAsync`.
   - Use C# `System.Threading.Lock` for synchronous mutual exclusion and `SemaphoreSlim` / bounded `Channel<T>` for async coordination.

---

## 4. Performance & Allocation Guardrails

1. **`Span<T>` / `ReadOnlySpan<T>` vs. `Memory<T>`**:
   - Prefer `ReadOnlySpan<char>` and `ReadOnlySpan<byte>` for synchronous parsing (`INumberBase<T>.TryParsePartial`, `Utf8.IsValid`, `Base64.DecodeFromUtf8`).
   - Use `ReadOnlyMemory<T>` / `Memory<T>` when state must cross `await` points or wrap into `ReadOnlyMemoryStream` / `WritableMemoryStream`.
2. **Bounded `stackalloc`**:
   - Use `stackalloc` only outside loops and cap stack buffer size with a compile-time constant (`const int MaxStackBytes = 256;`).
3. **`ArrayPool<T>.Shared` Rental Discipline**:
   - For temporary buffers larger than 256 bytes, rent from `ArrayPool<T>.Shared.Rent(minimumLength)`, slice to the exact length (`rented.AsSpan(0, minimumLength)`), and return in `finally` (`ArrayPool<T>.Shared.Return(rented, clearArray: containsSensitiveOrReferenceTypes)`).
4. **Frozen vs. Pre-Sized Collections**:
   - Use `FrozenDictionary<TKey, TValue>` / `FrozenSet<T>` for static or startup-initialized lookup tables.
   - Use C# 15 `[with(capacity: count), .. source]` for request-scoped `List<T>`, `HashSet<T>`, and `Dictionary<TKey, TValue>` allocations when item count is known or bounded.
5. **`ZstandardStream` & Streamless Compression**:
   - Prefer `ZstandardEncoder` / `ZstandardDecoder` over spans for fixed-buffer compression and `ZstandardStream` for streaming pipelines; always enforce maximum decompressed output sizes on untrusted input.

---

## 5. Clean Architecture & Strict Persistence Boundaries

Organize solutions into four strict dependency rings (outer layers depend inward; inner layers NEVER reference outer layers):

1. **Domain (`*.Domain`)**: Entities, Aggregates, Value Objects, `closed` Domain Events, Domain Services, Aggregate Repository interfaces (`IOrderRepository`), and `IUnitOfWork`. Zero external package or ORM dependencies.
2. **Application (`*.Application`)**: CQRS Commands/Queries, Command/Query Handlers, Pipeline Behaviors (Logging, Validation, Transaction), Read-Repository interfaces (`IOrderReadRepository`), Validators, AutoMapper/Mapperly mappings, and DTOs. **MUST NOT reference `Microsoft.EntityFrameworkCore` or inject `DbContext` directly.**
3. **Infrastructure (`*.Infrastructure`)**: EF Core `DbContext`, `IEntityTypeConfiguration<T>`, Aggregate Repository implementations, Read-Repository projection implementations, `EfUnitOfWork`, Migrations, and external adapters.
4. **Web API (`*.Api`)**: Minimal APIs or Controllers, `IExceptionHandler`, OpenAPI 3.2 configuration, Rate Limiting, Authentication/Authorization policies, SignalR hubs, and DI composition root. **MUST NOT inject `DbContext` into endpoints, controllers, or hubs.**

---

## 6. ASP.NET Core Web API & CQRS Standards

### 6.1 Endpoint Design & Typed Responses
* **MUST** keep endpoints thin—bind input DTOs, dispatch via CQRS sender/service, pattern-match the C# 15 `union` result exhaustively, and return `TypedResults` (Minimal APIs) or `ActionResult<T>` (Controllers).
* **MUST** accept and forward `CancellationToken cancellationToken` on every asynchronous endpoint.
* **MUST NOT** expose EF Core entities directly in API requests or responses.

```csharp
public static class OrdersEndpoints
{
    public static RouteGroupBuilder MapOrdersApi(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v{version:apiVersion}/orders")
            .WithTags("Orders")
            .RequireAuthorization("OrdersWrite")
            .RequireRateLimiting("DefaultApiPolicy");

        group.MapPost("/", CreateOrderAsync)
            .Produces<OrderCreatedResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        return group;
    }

    private static async Task<IResult> CreateOrderAsync(
        CreateOrderRequest request,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var command = new CreateOrderCommand(request.CustomerId, request.Lines);
        CommandResult<OrderCreatedResponse> result = await sender.Send(command, cancellationToken);

        return result switch
        {
            OrderCreatedResponse created => TypedResults.Created($"/api/v1/orders/{created.OrderId}", created),
            ValidationError validation => TypedResults.ValidationProblem(
                validation.Failures
                    .GroupBy(f => f.PropertyName)
                    .ToDictionary(g => g.Key, g => g.Select(x => x.ErrorMessage).ToArray())),
            NotFoundError notFound => TypedResults.Problem(
                title: "Resource Not Found",
                detail: $"{notFound.EntityName} ({notFound.Key}) was not found.",
                statusCode: StatusCodes.Status404NotFound),
            ConflictError conflict => TypedResults.Problem(
                title: "Conflict",
                detail: conflict.Reason,
                statusCode: StatusCodes.Status409Conflict)
        };
    }
}
```

### 6.2 Strict Command / Query Segregation (Zero Direct `DbContext` in Application/API)
* **Commands (`ICommand<TResponse>`)**:
  * Mutate state through Domain Aggregate Repositories (`IOrderRepository`) and commit once via `IUnitOfWork.SaveChangesAsync(cancellationToken)`.
  * Return a C# 15 `union` result (`CommandResult<T>`).
* **Queries (`IQuery<TResponse>`)**:
  * Strictly side-effect free (read-only).
  * Call a dedicated read port (`IOrderReadRepository`) defined in `*.Application` and implemented in `*.Infrastructure` using `.AsNoTracking()` and SQL-level DTO projection (`Select(...)` or `ProjectTo<TDto>(...)`).

---

## 7. Entity Framework Core 11, Repository Pattern & Unit of Work

### 7.1 EF Core 11 Standards
* **MUST** use asynchronous EF Core I/O methods (`ToListAsync`, `FirstOrDefaultAsync`, `SingleOrDefaultAsync`, `AnyAsync`, `CountAsync`, `SaveChangesAsync`) everywhere.
* **MUST** call `.AsNoTracking()` on all read-only queries inside Infrastructure read repositories and project directly to DTOs.
* **MUST** use `.AsSplitQuery()` when including multiple collection navigations to prevent Cartesian explosion.
* **MUST** explicitly project `SqlVector<T>` properties when needed, as EF Core 11 excludes vector columns from default entity `SELECT` projections.
* **SHOULD** use EF Core 11 `FullJoin`, `LeftJoin`, `RightJoin`, `ComplexProperty(...).ToJson()`, `EF.Functions.JsonContains`, and `EF.Functions.JsonPathExists` where supported by the database provider.

### 7.2 Aggregate-Rooted Repositories & Unit of Work
* **MUST** define one repository interface per **Aggregate Root** in the Domain layer (`IOrderRepository`), plus read-only query ports (`IOrderReadRepository`) in the Application layer when read projections are needed.
* **MUST NOT** return `IQueryable<T>` or expose `DbSet<T>` / `DbContext` outside `*.Infrastructure`.
* **MUST NOT** call `SaveChangesAsync()` inside repository `Add`, `Update`, or `Remove` methods—commits belong exclusively to `IUnitOfWork`.

```csharp
public interface IOrderRepository
{
    Task<Order?> GetByIdAsync(OrderId id, CancellationToken cancellationToken = default);
    Task<Order?> GetWithLinesAsync(OrderId id, CancellationToken cancellationToken = default);
    Task<bool> ExistsAsync(OrderId id, CancellationToken cancellationToken = default);
    void Add(Order order);
    void Remove(Order order);
}

public interface IOrderReadRepository
{
    Task<OrderSummaryDto?> GetSummaryByIdAsync(OrderId id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<OrderSummaryDto>> ListByCustomerAsync(CustomerId customerId, CancellationToken cancellationToken = default);
}

public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    Task ExecuteInTransactionAsync(
        Func<CancellationToken, Task> operation,
        CancellationToken cancellationToken = default);
}
```

---

## 8. AutoMapper & Compile-Time Mapping Governance

* **Governance Note**: Evaluate license compliance before upgrading AutoMapper packages (commercial versions require a paid license; compile-time source generators such as **Riok.Mapperly** or explicit C# static projection expressions are approved zero-overhead alternatives).
* **MUST** organize AutoMapper mappings into cohesive `Profile` classes inside `*.Application` and validate them in tests via `configurationProvider.AssertConfigurationIsValid()`.
* **MUST NOT** inject repositories, `DbContext`, or `IHttpContextAccessor` into mapping resolvers or converters.
* **MUST NOT** use `ReverseMap()` on domain aggregates; construct domain entities through factory methods or constructors that enforce invariants.

---

## 9. Mandatory Post-Edit Verification Checklist

Before finalizing any generated or modified .NET code, verify every item below:

- [ ] **Pre-Edit Checks Passed**: Target framework (`net11.0`), C# 15 language version, `<Nullable>enable</Nullable>`, GA-only NuGet dependencies, and `dotnet list package --vulnerable --include-transitive` verified.
- [ ] **C# 15 Idioms Applied**: Uses `union` types for expected outcomes/errors, `closed` hierarchies for domain states/events, `[with(...)]` collection expressions for capacity/comparer initialization, extension indexers only on non-shadowed signatures, and labeled `break`/`continue` for multi-loop exits.
- [ ] **Runtime & Numeric Safety**: Uses `ReadOnlyMemoryStream`/`WritableMemoryStream` for zero-copy stream wrapping, `Enumerable.FullJoin` for outer-join reconciliation, `IAsyncStartupValidator`/`AsyncValidationAttribute` for async validation, and avoids direct `double`-to-`decimal` literals/conversions.
- [ ] **Async & Cancellation Discipline**: Every I/O and EF Core call uses `async`/`await` and forwards `CancellationToken`.
- [ ] **Strict Layer & `IUnitOfWork` Boundaries**: Zero `DbContext` injections in `*.Api` or `*.Application`; zero `IQueryable<T>` return types or `SaveChangesAsync()` calls inside repositories.
- [ ] **API & Security Hygiene**: Endpoints accept/return DTOs only, map `union` errors to RFC 9457 `ProblemDetails`, and pass security/analyzer checks with zero warnings.