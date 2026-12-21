---
name: csharp-15-modern-idioms
title: "C# 15 Modern Idioms"
description: "Authoring and refactoring .cs files with idiomatic C# 15 and .NET 11 language constructs. USE FOR: C# 15 union types (and custom non-boxing [Union] structs) with exhaustive switches, closed class and record hierarchies, collection expression with(...) capacity and comparer arguments, extension blocks and extension indexers, labeled break and continue in nested loops, non-virtual static interface members on older runtimes, C# 14 to C# 15 breaking-change checks, file-scoped namespaces, primary constructors, required init DTO properties, params ReadOnlySpan<T>, and raw string literals. DO NOT USE FOR: auto-generated files, EF Core migrations or Designer snapshots, plain wire DTOs that need no union/hierarchy modeling, or projects pinned below net11.0 / LangVersion 15.0."
license: MIT
metadata:
  version: "1.1.0"
  target_framework: "net11.0"
  language_version: "15.0"
  pillar: "csharp15-modern-idioms"
  category: "dotnet"
  signal: "C# 15 (.NET 11) modern idioms and syntax refactoring: union types and non-boxing [Union] structs with exhaustive switch (no _ catch-all), closed hierarchies, collection expression [with(...)] arguments, extension indexers, labeled break/continue (IDE0410), non-virtual static interface members, C# 14->15 breaking changes, primary constructors, required/init, params ReadOnlySpan<T>, raw string literals"
---

# C# 15 Modern Idioms & Language Refactoring Governance (`.NET 11`)

Guide the authoring, modernization, and review of `.cs` files targeting **`.NET 11` (`net11.0`)** and **`C# 15` (`LangVersion` `15.0`)**.

> **Precedence & Companion Skills:**
> - Whenever a generic idiom conflicts with a `SharedFoundation` (`Shared.Foundation`) v4.0.1 contract (`Result<T>`, `IGenericRepository<T>`, `IUnitOfWork`, `GlobalExceptionMiddleware`, or additive cross-service integration contracts), **[shared-foundation-governance](../shared-foundation-governance/SKILL.md) strictly takes precedence**.
> - Detailed language reference, decision matrix, and breaking-changes sheet: **[C# 15 Engineering Reference](./references/c_15_language_features_skill.md)**.
> - Cross-reference [dotnet-csharp15-enterprise-governance](../dotnet-csharp15-enterprise-governance/SKILL.md) (§2.1–2.10 for enterprise architecture integration), [csharp-15-safety-performance](../csharp-15-safety-performance/SKILL.md) (for `unsafe`, spans, preview memory safety rules, and AOT), [csharp-expert](../../plugins/dotnet/skills/csharp-expert/SKILL.md), and [csharp-refactoring](../../plugins/dotnet/skills/csharp-refactoring/SKILL.md).

---

## 1. Positive Triggers (When to Load This Skill)

Load and enforce this skill when the task involves:
- Authoring new `.cs` domain models, application handlers, services, or extensions in a `net11.0` / `C# 15` project.
- Replacing `OneOf<...>` wrappers, boolean `(bool Success, T? Value, string? Error)` tuples, or marker interfaces with C# 15 `union` declarations.
- Modeling assembly-bounded domain state machines or algebraic data types with `closed` classes/records.
- Modernizing collection initialization (`new List<T>(capacity)`, `new HashSet<T>(comparer)`) to `[with(...)]` collection expressions.
- Replacing `GetByX(...)` lookup helpers on external/framework types with C# 15 `extension(...)` blocks and extension indexers.
- Eliminating boolean exit flags or `goto` labels in nested loops via C# 15 labeled `break` / `continue`.
- Adding non-virtual `static` helper members to interfaces targeting older runtimes without Default Interface Implementation (DIM) support.
- Reviewing or fixing C# 14 → C# 15 compiler breaking changes (`@closed`/`@union`, `@with(...)`, `InAttribute` / `CS0518`).
- Cleaning up legacy namespace blocks, boilerplate constructors, mutable request DTOs, `params T[]` array allocations, or escaped multi-line strings.

## 2. Negative Triggers (Do NOT Trigger When...)

Do **NOT** apply or force these idioms when:
- Inspecting or editing auto-generated code (`*.g.cs`, `*.Designer.cs`), EF Core migration files (`Migrations/*.cs`), or EF model snapshots (`*ModelSnapshot.cs`).
- Working on plain wire DTOs, database row projections, or configuration POCOs that only carry data and do not model a closed set of outcomes or state transitions.
- Authoring simple test fixtures or data builders where a plain literal or inline helper is clearer than a `union` or `closed` hierarchy.
- Editing projects targeting `net10.0` or earlier unless the user has explicitly requested a `.NET 11` / `C# 15` migration.
- Modifying cross-service `Shared.Foundation.Application.Contracts.DependencyGraph` V1 records (which must remain open and additive across NuGet consumers).

---

## 3. Enforceable Rules & Measurable Code-Smell Thresholds

### Rule 1: Union Types (`union`) for Closed Outcome Sets
- **Requirement:** Declare a C# 15 `public union` (e.g., `public union LookupResult<T>(Success<T>, ValidationError, NotFound);`) whenever a method returns one of **2 to 5 distinct outcome types** that do not share inheritance.
- **Non-Boxing & Semantics Guard:** Shorthand `union` declarations box value-type cases into `object?`, forbid instance fields/auto-properties/field-like events, and do not synthesize record equality/cloning/deconstruction. On hot allocation-free paths storing value types, use a custom `[Union]` `readonly struct` implementing `IUnion` with `HasValue` + `TryGetValue` (or nested `IUnionMembers`). Remember `outcome is null` checks the contained `Value`, while `{ }` checks the wrapper struct itself.
- **Code-Smell Threshold:** Flag any method returning a tuple with `>= 2` nullable slots (`(bool Ok, T? Value, string? Error)`), any `OneOf<...>` package reference in `net11.0` code, or any empty marker interface (`public interface ICommandOutcome { }`) with `0` members.

### Rule 2: Closed Hierarchies (`closed`) for Assembly-Bounded Inheritance
- **Requirement:** Mark base domain state classes and records `closed` (`public closed record PolicyState;`) when all direct subtypes are defined in the same assembly and external derivation must be prevented at compile time.
- **Transitivity & Metadata Rule:** `closed` is implicitly `abstract` (cannot combine with `abstract`, `sealed`, or `static`) and is **not transitive**: mark every direct subtype `sealed` (end hierarchy), `closed` (bounded sub-tree), or unmarked only when an intentional open extension hatch is documented. Emitted metadata uses `[IsClosedType]` and `[CompilerFeatureRequired("ClosedClasses")]`.
- **Polymorphic JSON Integration:** Pair `closed` hierarchies serialized over JSON with `[JsonPolymorphic(InferClosedTypePolymorphism = true)]` so `System.Text.Json` infers derived cases without manual `[JsonDerivedType]` repetition.
- **Exclusion:** Never mark EF Core entity classes (which require runtime proxy subclassing if lazy loading/proxies are used) or cross-assembly contract base types as `closed`.

### Rule 3: Collection Expression Arguments (`with(...)`)
- **Requirement:** When materializing a `List<T>`, `HashSet<T>`, or `Dictionary<TKey, TValue>` with a known capacity (`Count` / `Length` available) or a custom `IEqualityComparer<T>` / `StringComparer`, use a C# 15 collection expression with a leading `with(...)` element (`[with(capacity: items.Count), .. items]`, `[with(StringComparer.OrdinalIgnoreCase), .. keys]`).
- **Constraints:** `with(...)` MUST be the first element (arguments evaluate once left-to-right before elements); it is **not supported** for `T[]`, `Span<T>`, or `ReadOnlySpan<T>`; it disallows `dynamic` arguments; and arguments do not participate in target-type overload resolution or generic inference (`CS0411`). For custom `[CollectionBuilder]` types, extra args precede `ReadOnlySpan<T>`.
- **Code-Smell Threshold:** Flag `new List<T>(capacity)` or `new HashSet<T>(comparer)` immediately followed by `.Add(...)` / `.AddRange(...)` or a `foreach` copy loop (`>= 1` post-construction population statements).
- **Parser Escape Note:** If invoking a method literally named `with` inside `[...]`, escape it as `@with(...)`.

### Rule 4: Extension Blocks & Extension Indexers (`extension(...)`)
- **Requirement:** Group cohesive extension methods, properties, and indexers for an external or framework receiver type inside a C# 15 `extension(TReceiver receiver)` block (named receiver required; static extension blocks cannot declare indexers), and expose an extension indexer (`public TValue? this[TKey key] => ...`) for key/index lookups when the receiver does not already declare a conflicting instance indexer.
- **Modifier Constraints:** Supports `get`/`set`, expression bodies, `ref`-returning accessors, `scoped` parameters, `[IndexerName]`, and multi-parameter indexers. Disallows `abstract`, `virtual`, `override`, `new`, `sealed`, `partial`, `protected`, and `init` (no `this` reference inside body).
- **Code-Smell Threshold:** Flag static helper classes declaring `>= 2` `GetBy*(this TReceiver ...)` or `TryGet*(this TReceiver ...)` extension methods on the same receiver type that take a single strongly typed key or index parameter.

### Rule 5: Labeled `break` and `continue` (`IDE0410`)
- **Requirement:** In nested `for`, `foreach`, `while`, or `do` loops (`>= 2` loop levels), use a descriptive loop label (`outerLoop:`, `batchLoop:`, `sheetLoop:`) with `break outerLoop;` or `continue outerLoop;` to exit or advance an enclosing loop directly. `break label;` targets enclosing loops or `switch`; `continue label;` targets loops only.
- **Attachment & `finally` Semantics:** In chained labels (`a: b: while (...)`), only the directly attached label (`b`) targets the loop. Intervening `finally` blocks run innermost-to-outermost, and jumps cannot exit a `finally` block. Configure `IDE0410` via `csharp_style_prefer_labeled_jump_statements` in `.editorconfig`.
- **Code-Smell Threshold:** Flag **100% (`> 0` occurrences)** of mutable boolean sentinel variables (`bool stopOuter = false;`, `bool skipBatch = false;`) or `goto` statements used to break/continue across nested loops.

### Rule 6: Non-Virtual Static Interface Members (Multi-TFM / Older Runtime Compatibility)
- **Requirement:** Non-virtual `static` helper members declared inside an `interface` (e.g., `public static decimal RoundAmount(...) => ...`) are usable in C# 15 even on older runtimes without Default Interface Implementation (DIM) support.
- **Boundary:** Instance default implementations, `static abstract` / `static virtual` members, and `protected` interface modifiers still require DIM-capable runtimes.

### Rule 7mell Threshold:** Flag **100% (`> 0` occurrences)** of mutable boolean sentinel variables (`bool stopOuter = false;`, `bool skipBatch = false;`) or `goto` statements used to break/continue across nested loops.

### Rule 6: Modern C# 15 Baseline Hygiene
- **File-Scoped Namespaces:** Enforce `namespace MyCompany.MyService.Feature;` (`IDE0161`) across **100%** of `.cs` files (`0` block-indented namespaces).
- **Primary Constructors for DI:** Use primary constructors on `sealed` services, controllers, MediatR handlers, and consumers (`public sealed class OrderHandler(IUnitOfWork unitOfWork)`) and reference the captured parameter directly without declaring redundant `private readonly` backing fields (`0` duplicate field assignments unless the field is mutated or exposed).
- **Immutable DTOs & Commands (`required` + `init`):** Every command, query, and request/response DTO property that is not populated via a positional record constructor MUST use `init` (never `set`) and `required` when non-optional.
- **`params ReadOnlySpan<T>`:** Use `params ReadOnlySpan<T>` instead of `params T[]` on synchronous helper/formatting methods so callers with `<= 8` inline arguments allocate zero heap arrays.
- **Raw String Literals (`"""`):** Use raw string literals (`""" ... """`) whenever a string literal spans `>= 2` lines (SQL, JSON, XML, RegEx) or contains `>= 2` escaped quotes/backslashes (`\"`, `\\`).

---

## 4. Anti-Patterns & Before/After Code Examples (`.NET 10 / C# 14` -> `.NET 11 / C# 15`)

### 4.1 Union Types (`union`) & Closed Hierarchies (`closed`) with Exhaustive Matching

```csharp
// BEFORE (.NET 10 / C# 14): Marker interface + OneOf wrapper + non-exhaustive wildcard switch
public interface ILookupOutcome;
public sealed record LegacyFound<T>(T Item) : ILookupOutcome;
public sealed record LegacyValidationError(string Field, string Message) : ILookupOutcome;
public sealed record LegacyNotFound(int Id) : ILookupOutcome;

public abstract record PolicyLifecycleState
{
    private PolicyLifecycleState() { }
    public sealed record Quoted(decimal Premium) : PolicyLifecycleState;
    public sealed record Bound(DateOnly EffectiveDate) : PolicyLifecycleState;
}

public static string FormatLegacy(ILookupOutcome outcome) => outcome switch
{
    LegacyFound<string> f => f.Item,
    _ => "Error" // Hides newly added outcome types at compile time!
};

// AFTER (.NET 11 / C# 15): Native union + closed hierarchy + compiler-enforced exhaustive switches
namespace Underwriting.Domain.Policies;

public sealed record Success<T>(T Value);
public sealed record ValidationError(string Field, string Message);
public sealed record NotFound(int EntityId);

public union LookupResult<T>(Success<T>, ValidationError, NotFound);

[JsonPolymorphic(InferClosedTypePolymorphism = true)]
public closed record PolicyLifecycleState;
public sealed record QuotedState(decimal Premium) : PolicyLifecycleState;
public sealed record BoundState(DateOnly EffectiveDate, int BoundByUserId = 999) : PolicyLifecycleState;
public sealed record DeclinedState(string Reason) : PolicyLifecycleState;

public static class PolicyOutcomeFormatter
{
    // No '_' catch-all: adding a new member to LookupResult<T> or PolicyLifecycleState fails compilation (CS8509)
    public static string DescribeLookup(LookupResult<PolicyLifecycleState> result) => result switch
    {
        Success<PolicyLifecycleState> s => DescribeState(s.Value),
        ValidationError err => $"Invalid({err.Field}: {err.Message})",
        NotFound nf => $"Missing({nf.EntityId})"
    };

    public static string DescribeState(PolicyLifecycleState state) => state switch
    {
        QuotedState q => $"Quoted:{q.Premium:F2}",
        BoundState b => $"Bound:{b.EffectiveDate:O}:User{b.BoundByUserId}",
        DeclinedState d => $"Declined:{d.Reason}"
    };
}
```

### 4.2 Collection Expression `with(...)`, Extension Indexers & Labeled Loops

```csharp
// BEFORE (.NET 10 / C# 14): Constructor capacity/comparer boilerplate, GetBy* helper, and boolean loop flags
public static class LegacySubmissionBatchProcessor
{
    public static string? GetHeaderValue(this HttpRequestHeaders headers, HeaderKey key) =>
        headers.TryGetValues(key.Name, out var values) ? values.FirstOrDefault() : null;

    public static List<string> CollectValidCodes(IReadOnlyList<SubmissionBatch> batches, IEnumerable<string> seedCodes)
    {
        var seen = new HashSet<string>(seedCodes, StringComparer.OrdinalIgnoreCase);
        var output = new List<string>(batches.Count * 4);
        bool abortAll = false;

        foreach (var batch in batches)
        {
            bool skipBatch = false;
            foreach (var item in batch.Items)
            {
                if (item.IsCorrupted) { abortAll = true; break; }
                if (item.IsDuplicate) { skipBatch = true; break; }
            }
            if (abortAll) break;
            if (skipBatch) continue;

            foreach (var item in batch.Items)
            {
                if (seen.Add(item.Code)) output.Add(item.Code);
            }
        }
        return output;
    }
}

// AFTER (.NET 11 / C# 15): [with(...)] collection expressions, extension indexer, and labeled break/continue
namespace Underwriting.Application.Batches;

public readonly record struct HeaderKey(string Name)
{
    public static HeaderKey CorrelationId => new("X-Correlation-Id");
    public static HeaderKey TenantId => new("X-Tenant-Id");
}

public static class SubmissionBatchExtensions
{
    extension(HttpRequestHeaders headers)
    {
        public string? this[HeaderKey key] =>
            headers.TryGetValues(key.Name, out var values) ? values.FirstOrDefault() : null;
    }

    public static List<string> CollectValidCodes(
        IReadOnlyList<SubmissionBatch> batches,
        ReadOnlySpan<string> seedCodes)
    {
        HashSet<string> seen = [with(StringComparer.OrdinalIgnoreCase), .. seedCodes];
        List<string> output = [with(capacity: batches.Count * 4)];

    batchLoop:
        foreach (var batch in batches)
        {
            foreach (var item in batch.Items)
            {
                if (item.IsCorrupted)
                {
                    break batchLoop;
                }
                if (item.IsDuplicate)
                {
                    continue batchLoop;
                }
            }

            foreach (var item in batch.Items)
            {
                if (seen.Add(item.Code))
                {
                    output.Add(item.Code);
                }
            }
        }

        return output;
    }
}
```

### 4.3 Modern C# 15 Baseline: Primary Constructors, `required init`, `params ReadOnlySpan<T>` & Raw Strings

```csharp
// BEFORE (.NET 10 / C# 14): Block namespace, backing field ceremony, mutable DTO, params array allocation, escaped SQL
namespace Underwriting.Application.Pricing
{
    public class LegacyEndorseRequest
    {
        public int PolicyId { get; set; }
        public string RequestedByEmail { get; set; } = string.Empty;
    }

    public class LegacyTagFormatter
    {
        private readonly TimeProvider _timeProvider;
        public LegacyTagFormatter(TimeProvider timeProvider) { _timeProvider = timeProvider; }

        public string JoinTags(params string[] tags) => string.Join("|", tags);

        public const string LookupSql = "SELECT \"Id\", \"Code\"\nFROM \"dbo\".\"Endorsements\"\nWHERE \"CreatedBy\" = @userId;";
    }
}

// AFTER (.NET 11 / C# 15): File-scoped namespace, primary constructor, required init, params ReadOnlySpan<T>, raw string
namespace Underwriting.Application.Pricing;

public sealed record EndorsePolicyRequest
{
    public required int PolicyId { get; init; }
    public required string RequestedByEmail { get; init; } // e.g., "underwriter.999@example.test"
    public int RequestedByUserId { get; init; } = 999;
}

public sealed class EndorsementTagFormatter(TimeProvider timeProvider)
{
    public string FormatAuditStamp(params ReadOnlySpan<string> tags)
    {
        var timestamp = timeProvider.GetUtcNow();
        return $"{timestamp:O}:{string.Join('|', tags)}";
    }

    public const string LookupSql = """
        SELECT "Id", "Code"
        FROM "dbo"."Endorsements"
        WHERE "CreatedBy" = @userId;
        """;
}
```
4 → C# 15 Breaking Changes Checked:** Escaped `@closed` / `@union` / `@with(...)` collisions checked, minimal TFMs supply `System.Runtime.InteropServices.InAttribute` (`CS0518`), and ref-safety on collection expressions audited (see [C# 15 Engineering Reference](./references/c_15_language_features_skill.md)).
- [ ] **C# 1
---

## 5. Verification Checklist

- [ ] **Exhaustive `union` Switches:** Closed outcome sets use `public union` (without colliding with `Shared.Foundation.Common.Results.Result<T>`) and every `switch` omits `_ =>` wildcards (`CS8509` active).
- [ ] **Bounded `closed` Hierarchies:** Assembly-internal state hierarchies use `closed` on the root and `sealed` (or `closed`) on every direct subtype, paired with `[JsonPolymorphic(InferClosedTypePolymorphism = true)]` when serialized.
- [ ] **`[with(...)]` Collection Literals:** Pre-sized or custom-comparer collections use `[with(capacity: ...), .. items]` or `[with(comparer: ...), .. items]` instead of constructor + loop boilerplate.
- [ ] **Extension Indexers:** External/framework key lookups use `extension(TReceiver)` blocks with `public T this[TKey key]` indexers rather than `GetByX(...)` methods.
- [ ] **Zero Loop Sentinel Flags:** Nested loops use `break <label>;` and `continue <label>;` with zero boolean exit flags or `goto` statements.
- [ ] **C# 15 Baseline Cleanliness:** File-scoped namespaces, primary constructors on DI classes, `required` + `init` on DTOs/commands, `params ReadOnlySpan<T>` on variadic helpers, and raw string literals (`"""`) on multi-line/escaped text.
