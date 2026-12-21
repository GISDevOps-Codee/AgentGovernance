---
name: csharp-15-safety-performance
title: "C# 15 Safety & Performance"
description: "Memory safety, zero-allocation hot paths, source-generated Native AOT readiness, and async concurrency guardrails in C# 15 and .NET 11. USE FOR: narrowing C# 15 unsafe blocks strictly to memory-unsafe operations, zero-allocation Span<T>/ReadOnlySpan<T>/Memory<T>/ArrayPool<T>/SearchValues<T> hot paths, [LoggerMessage]/[JsonSerializable]/[GeneratedRegex] source generation, CancellationToken propagation, and eliminating .Result/.Wait() sync-over-async or async void hazards. DO NOT USE FOR: cold startup wiring, EF Core migration snapshots, simple CRUD DTOs with no hot-path constraints, or forcing PublishAot=true onto standard Shared.Foundation hosts that rely on EF Core/MediatR/AutoMapper/Aspose reflection."
license: MIT
metadata:
  version: "1.1.0"
  target_framework: "net11.0"
  language_version: "15.0"
  pillar: "csharp15-safety-performance"
  category: "dotnet"
  signal: "C# 15 (.NET 11) memory safety, zero-allocation hot paths, AOT source generation, and async concurrency: narrow unsafe scopes, opt-in preview updated-memory-safety-rules ([RequiresUnsafe], safe keyword), non-boxing [Union] structs, Span<T>/Memory<T>/ArrayPool<T>/SearchValues<T>, [LoggerMessage]/[JsonSerializable]/[GeneratedRegex], CancellationToken propagation, no .Result/.Wait() or async void"
---

# C# 15 Memory Safety, Zero-Allocation Hot Paths, Source Generation & Async Governance (`.NET 11`)

Enforce memory safety, zero-allocation throughput, compile-time source generation, and deadlock-free asynchronous concurrency in C# 15 and .NET 11.

> **Precedence & Companion Skills:**
> - **Mandatory `Shared.Foundation` AOT Scope Rule ([shared-foundation-governance](../shared-foundation-governance/SKILL.md) §3.2):** Standard `SharedFoundation` (`Shared.Foundation`) v4.0.1 microservice hosts rely on EF Core 11, MediatR 15, AutoMapper 17, and Aspose.Cells 23.5.0 runtime reflection. Apply `[LoggerMessage]`, `[GeneratedRegex]`, and `[JsonSerializable]` in hot paths everywhere, but enforce full `PublishAot=true` / `<IsAotCompatible>true</IsAotCompatible>` only on isolated AOT CLI tools, calculation sidecars, or libraries—never break `AddSharedFoundation` assembly scanning.
> - Cross-reference [C# 15 Engineering Reference](../csharp-15-modern-idioms/references/c_15_language_features_skill.md) (for custom non-boxing `[Union]` structs and opt-in preview memory safety details), [dotnet-advanced-runtime-patterns](../dotnet-advanced-runtime-patterns/SKILL.md) (for SIMD `TensorPrimitives`, `stackalloc` bounds, `ArrayPool<T>` lifecycle, and `ReadOnlyMemoryStream`/`ZstandardStream`), [dotnet-aot-compat](../../plugins/dotnet-upgrade/skills/dotnet-aot-compat/SKILL.md), [analyzing-dotnet-performance](../../plugins/dotnet-diag/skills/analyzing-dotnet-performance/SKILL.md), and [dotnet-pinvoke](../../plugins/dotnet-advanced/skills/dotnet-pinvoke/SKILL.md).

---

## 1. Positive Triggers (When to Load This Skill)

Load and enforce this skill when the task involves:
- Writing or reviewing `unsafe` code, pointer interop, `FixedBuffer`, or low-level binary serialization in C# 15.
- Optimizing parsing, pricing/actuarial calculation loops, middleware, or high-frequency message/stream processing.
- Introducing logging, JSON serialization, or regular expressions in performance-sensitive or AOT-compatible components.
- Authoring or auditing `async` / `await` endpoints, MediatR handlers, `BackgroundService` workers, `IAsyncStartupValidator` validators, or I/O adapters.

## 2. Negative Triggers (Do NOT Trigger When...)

Do **NOT** trigger or over-optimize when:
- Editing one-time cold startup configuration (`Program.cs` DI registration), EF Core migrations, or test fixture setup where `Span<T>` / `ArrayPool<T>` adds ceremony without measurable benefit.
- Working on standard `Shared.Foundation` Web API hosts that use `AddSharedFoundation(...)`—do not add `<PublishAot>true</PublishAot>` to hosts referencing EF Core 11, AutoMapper 17, or Aspose.Cells 23.5.0.
- Inspecting top-level UI framework event handlers (WinForms/MAUI `void Button_Click(object? sender, EventArgs e)`) where the framework signature mandates `async void`.

---

## 3. Enforceable Rules & Measurable Thresholds

### Rule 1: C# 15 `unsafe` Scope & Opt-In Memory Safety Redesign (Preview)
- **Narrow `unsafe` Blocks (GA Default):** Never mark an entire class, struct, or multi-statement method `unsafe` when only **1–3 statements** perform actual memory-unsafe operations (pointer dereferencing `*ptr`, `ptr->Member`, pointer indexing `ptr[i]`, or pointer arithmetic). Keep the method signature safe and wrap **only** the dereferencing statements in a local `unsafe { ... }` block after validating bounds on safe `Span<T>` / `ReadOnlySpan<T>` slices.
- **Preview-Only Memory Safety Redesign (`updated-memory-safety-rules`):** Do **not** enable `<LangVersion>preview</LangVersion>` or `<Features>$(Features);updated-memory-safety-rules</Features>` in production `.csproj` files unless explicitly requested and approved. Only in projects that explicitly opt in:
  - Pointer type declarations (`int*`), address-of (`&x`), `fixed` statements, `stackalloc` to pointer, and `sizeof(T)` on unmanaged types no longer require `unsafe`.
  - Indirection (`*p`), `p->m`, `p[i]`, function pointer calls, fixed-size buffers, and uninitialized `stackalloc` to `Span<T>` under `[SkipLocalsInit]` still require `unsafe { ... }` or `unsafe(expr)`.
  - `unsafe` on a member signature emits `[RequiresUnsafe]` as a caller-audited contract (it no longer makes the method body unsafe), and the new `safe` keyword is required on `extern` declarations (including `[LibraryImport]`) and instance fields inside explicit/packed/sized layouts.
  - Check for `safe` type-name collisions when enabling the preview feature.
- **Code-Smell Threshold:** Flag **100% (`> 0`)** of `public unsafe` or `internal unsafe` method signatures that can accept `Span<T>` / `ReadOnlySpan<T>` instead of raw `T*` pointers, and flag any `unsafe` block spanning `> 10` lines of code.

### Rule 2: Zero-Allocation Hot Paths (`Span<T>`, `Memory<T>`, `ArrayPool<T>`, `SearchValues<T>`)
- **Non-Boxing Value-Type Unions:** On hot allocation-free paths storing value types (`int`, `decimal`, `bool`), prefer a custom `[Union]` `readonly struct` implementing `IUnion` with `HasValue` + `TryGetValue` over shorthand `union` declarations (which box value types into `object?`). See [C# 15 Engineering Reference](../csharp-15-modern-idioms/references/c_15_language_features_skill.md).
- **Synchronous Parsing & Slicing:** Use `ReadOnlySpan<char>` / `ReadOnlySpan<byte>`, `Span<T>`, `MemoryExtensions.Split` (span enumerator), and `UTF8` / `ISpanParsable<T>` APIs instead of `string.Substring`, `string.Split`, or `.ToArray()` inside loops.
- **Async Boundary Buffers:** Because `Span<T>` cannot cross `await` points (and C# 15 scopes stack-backed `[...]` span collection expressions to the declaration block), use `ReadOnlyMemory<T>` / `Memory<T>` across `await` boundaries and wrap them with `.NET 11` `ReadOnlyMemoryStream` / `WritableMemoryStream` (see [dotnet-advanced-runtime-patterns](../dotnet-advanced-runtime-patterns/SKILL.md) §1.2).
- **Repeated Character/Byte Searches (`CA1870`):** Cache `static readonly SearchValues<char>` or `SearchValues<byte>` (`SearchValues.Create(...)`) whenever `IndexOfAny`, `ContainsAny`, or `IndexOfAnyExcept` is called with a constant set of `>= 2` characters/bytes.
- **Bounded Stack vs. Pool Threshold:** Use `stackalloc` only outside loops for `<= 256` bytes (`<= 512` bytes absolute ceiling); for buffers `> 256` bytes, rent from `ArrayPool<T>.Shared.Rent(minLength)`, slice to exact length (`rented.AsSpan(0, minLength)`), and return inside `finally` (`clearArray: true` for sensitive or reference data).
- **Code-Smell Threshold:** Flag any `.Substring(...)`, `string.Split(...)`, `.ToList()`, `.ToArray()`, or LINQ closure allocation inside a `for`/`foreach`/`while` hot loop or HTTP middleware.

### Rule 3: Source Generation & Native AOT Readiness (`[LoggerMessage]`, `[JsonSerializable]`, `[GeneratedRegex]`)
- **Compile-Time Structured Logging (`CA1848` / `SYSLIB1006`):** Use `[LoggerMessage]` partial methods (including `.NET 11` generic `[LoggerMessage]` methods with `: struct` / `: Enum` constraints) in hot paths, middleware, and loops so disabled log levels incur **zero** boxing or params-array allocations.
- **Source-Generated JSON (`IL2026` / `IL3050`):** Define a `JsonSerializerContext` with `[JsonSerializable(typeof(...))]` (and `[JsonSourceGenerationOptions(InferClosedTypePolymorphism = true)]` for C# 15 `closed` hierarchies) and pass the generated `JsonTypeInfo<T>` / context overload when serializing on hot paths or in AOT-targeted components.
- **Compile-Time Regular Expressions (`SYSLIB1045`):** Replace `new Regex("...", RegexOptions.Compiled)` and static `Regex.IsMatch` calls with `[GeneratedRegex("...", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]` partial methods (with an explicit match timeout `matchTimeoutMilliseconds: 1000` when matching untrusted input).
- **Code-Smell Threshold:** Flag `0` tolerance for `Reflection.Emit`, `Type.GetType(dynamicName)`, or `new Regex(...)` inside request/message handling paths; flag any `IL2xxx` or `IL3xxx` warning suppression (`#pragma warning disable IL2026`).

### Rule 4: Async & Concurrency Guardrails (`CA2016`, `VSTHRD002`, `VSTHRD100`)
- **`CancellationToken` Propagation (`CA2016`):** Every asynchronous method performing I/O, database queries (`IGenericRepository<T>`, `IRawSqlExecutor`, `IUnitOfWork`), HTTP calls, caching, or messaging MUST accept `CancellationToken cancellationToken = default` as its final parameter and forward it to every awaited call.
- **Zero Sync-Over-Async Blocking (`VSTHRD002`):** Strictly forbid `.Result`, `.Wait()`, `.GetAwaiter().GetResult()`, and `Task.Run(...).Result` in application, API, startup validation (use `.NET 11` `IAsyncStartupValidator` / `IAsyncValidateOptions<T>`), and attribute validation (use `AsyncValidationAttribute` / `IAsyncValidatableObject`).
- **Ban `async void` (`VSTHRD100`):** Never declare `async void` methods (`0` occurrences allowed in services, handlers, background workers, or tests); always return `Task` or `ValueTask`. In `.NET 11`, unhandled exceptions in `BackgroundService.ExecuteAsync` always terminate the host—wrap worker iterations in `try { ... } catch (Exception ex) when (ex is not OperationCanceledException)`.
- **Scoped Concurrency Safety:** Never share a scoped `IUnitOfWork` or repository across `Task.WhenAll` or `Parallel.ForEachAsync`; resolve an isolated scope per concurrent task via `IUnitOfWorkFactory.Create()`.

---

## 4. Anti-Patterns & Before/After Code Examples (`.NET 10 / C# 14` -> `.NET 11 / C# 15`)

### 4.1 Narrowing C# 15 `unsafe` Scope & Zero-Allocation `SearchValues<T>` + `ArrayPool<T>`

```csharp
// BEFORE (.NET 10 / C# 14): Entire public API marked unsafe, string.Split heap allocations, per-call char[] search
public static unsafe class LegacyTelemetryParser
{
    public static unsafe uint ReadBigEndianHeader(byte* rawBuffer, int length)
    {
        if (length < 4) throw new ArgumentOutOfRangeException(nameof(length));
        return ((uint)rawBuffer[0] << 24) | ((uint)rawBuffer[1] << 16) | ((uint)rawBuffer[2] << 8) | rawBuffer[3];
    }

    public static int CountValidTokens(string payload)
    {
        var parts = payload.Split([';', '|', ','], StringSplitOptions.RemoveEmptyEntries);
        return parts.Count(p => p.IndexOfAny(['!', '?', '*']) < 0);
    }
}

// AFTER (.NET 11 / C# 15): Safe Span<byte> signature with minimal local unsafe block + cached SearchValues<char>
namespace Telemetry.Processing;

public static class TelemetryFrameParser
{
    private static readonly SearchValues<char> ForbiddenTokenChars = SearchValues.Create("!?*");

    public static uint ReadHeaderChecksum(ReadOnlySpan<byte> frame)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(frame.Length, sizeof(uint));

        // Safe bounds check completed above; narrow unsafe block strictly to the pointer dereference
        unsafe
        {
            fixed (byte* ptr = frame)
            {
                uint raw = *(uint*)ptr;
                return BitConverter.IsLittleEndian ? BinaryPrimitives.ReverseEndianness(raw) : raw;
            }
        }
    }

    public static int CountValidTokens(ReadOnlySpan<char> payload)
    {
        int validCount = 0;
        foreach (Range segment in payload.SplitAny(';', '|', ','))
        {
            ReadOnlySpan<char> token = payload[segment];
            if (!token.IsEmpty && !token.ContainsAny(ForbiddenTokenChars))
            {
                validCount++;
            }
        }
        return validCount;
    }
}
```

### 4.2 Source-Generated `[LoggerMessage]`, `[JsonSerializable]` & `[GeneratedRegex]`

```csharp
// BEFORE (.NET 10 / C# 14): Boxing log interpolation, runtime Regex compilation, reflection JsonSerializer
public sealed class LegacyClaimAuditService(ILogger<LegacyClaimAuditService> logger)
{
    private static readonly Regex PolicyRefRegex = new(@"^POL-\d{6}-[A-Z]{2}$", RegexOptions.Compiled);

    public string SerializeIfValid(ClaimAuditRecord record)
    {
        if (!PolicyRefRegex.IsMatch(record.PolicyReference))
        {
            logger.LogWarning($"Invalid policy reference {record.PolicyReference} for user {record.UserId}");
            return "{}";
        }
        return JsonSerializer.Serialize(record);
    }
}

// AFTER (.NET 11 / C# 15): Zero-allocation [LoggerMessage], [GeneratedRegex], and [JsonSerializable] context
namespace Claims.Auditing;

public sealed record ClaimAuditRecord(
    string PolicyReference,
    int UserId = 999,
    string AuditorEmail = "auditor.999@example.test");

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(ClaimAuditRecord))]
internal sealed partial class ClaimAuditJsonContext : JsonSerializerContext;

public sealed partial class ClaimAuditSerializer(ILogger<ClaimAuditSerializer> logger)
{
    [GeneratedRegex(@"^POL-\d{6}-[A-Z]{2}$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 500)]
    private static partial Regex PolicyRefPattern();

    [LoggerMessage(
        EventId = 4101,
        Level = LogLevel.Warning,
        Message = "Rejected invalid policy reference {PolicyReference} for user {UserId}")]
    private partial void LogInvalidPolicyReference(string policyReference, int userId);

    public string SerializeIfValid(ClaimAuditRecord record)
    {
        if (!PolicyRefPattern().IsMatch(record.PolicyReference))
        {
            LogInvalidPolicyReference(record.PolicyReference, record.UserId);
            return "{}";
        }

        return JsonSerializer.Serialize(record, ClaimAuditJsonContext.Default.ClaimAuditRecord);
    }
}
```

### 4.3 Async & Concurrency Guardrails: Eliminating `.Result` and `async void`

```csharp
// BEFORE (.NET 10 / C# 14): async void fire-and-forget, .Result deadlock risk, missing CancellationToken
public sealed class LegacyRateRefreshController(IRateFeedClient feedClient)
{
    public void TriggerRefreshFireAndForget(int portfolioId) => RefreshInternalAsync(portfolioId);

    private async void RefreshInternalAsync(int portfolioId)
    {
        var snapshot = feedClient.FetchLatestAsync(portfolioId, CancellationToken.None).Result; // Deadlock + thread-pool starvation!
        await feedClient.PublishSnapshotAsync(snapshot, CancellationToken.None);
    }
}

// AFTER (.NET 11 / C# 15): End-to-end Task + CancellationToken propagation
namespace Pricing.Application.Rates;

public sealed class RateRefreshService(IRateFeedClient feedClient)
{
    public async Task RefreshPortfolioAsync(int portfolioId, CancellationToken cancellationToken = default)
    {
        var snapshot = await feedClient.FetchLatestAsync(portfolioId, cancellationToken);
        await feedClient.PublishSnapshotAsync(snapshot, cancellationToken);
    }
}
```

---

## 5. Verification Checklist

- [ ] **Narrow `unsafe` Scope:** Public/internal APIs accept `Span<T>` / `ReadOnlySpan<T>` rather than raw pointers where possible, and `unsafe { ... }` blocks wrap only the exact pointer-dereferencing statements (`<= 10` lines).
- [ ] **Zero Hot-Path Allocations:** Hot loops and middleware use `ReadOnlySpan<T>`, `SearchValues<T>` (`CA1870`), bounded `stackalloc` (`<= 256` bytes outside loops), or `ArrayPool<T>.Shared` returned in `finally`—zero `.Substring`, `string.Split`, or LINQ allocations per iteration.
- [ ] **Compile-Time Source Generators:** Hot paths and AOT-targeted components use `[LoggerMessage]` (`CA1848`), `[GeneratedRegex]` (`SYSLIB1045`), and `JsonSerializerContext` (`[JsonSerializable]`) with zero `IL2xxx`/`IL3xxx` suppressions.
- [ ] **`CancellationToken` End-to-End (`CA2016`):** Every async I/O signature accepts `CancellationToken cancellationToken = default` and forwards it to all awaited calls.
- [ ] **Zero Sync-Over-Async or `async void`:** Confirmed `0` uses of `.Result`, `.Wait()`, `.GetAwaiter().GetResult()`, or `async void` in application/service/handler/test code.
