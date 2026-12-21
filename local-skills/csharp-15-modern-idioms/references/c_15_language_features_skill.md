# C# 15 Engineering Reference (`.NET 11` GA)

> **Scope & Governance Note:** This reference adapts the supplied C# 15 language features guide for use by [C# 15 Modern Idioms](../SKILL.md), [C# 15 Safety & Performance](../../csharp-15-safety-performance/SKILL.md), and [.NET 11 & C# 15 Enterprise Governance](../../dotnet-csharp15-enterprise-governance/SKILL.md). For `Shared.Foundation` consumers, [Shared Foundation Governance](../../shared-foundation-governance/SKILL.md) takes precedence on any conflict. Some code snippets below are illustrative fragments (`/* ... */`) rather than standalone compilable units.

**Baseline:** C# 15 shipped with **.NET 11 GA (November 10–12, 2026)** as the default language version for `net11.0` projects. Six language features are Generally Available (GA), and one (Memory Safety Redesign) is an opt-in **preview** feature.

---

## Feature Overview Matrix

| Feature | Status | Core Construct / Attribute | Primary Use Case |
| :--- | :--- | :--- | :--- |
| **Union types** | GA | `union`, `[Union]`, `IUnion` | Closed, non-inheritance sum types with exhaustive switching & `System.Text.Json` support |
| **Closed hierarchies** | GA | `closed`, `[IsClosedType]` | Assembly-sealed direct inheritance enabling exhaustive class-hierarchy switches |
| **Collection expression arguments** | GA | `[with(...), ...]` | Pass capacity, comparers, or factory arguments to constructors or `[CollectionBuilder]` |
| **Extension indexers** | GA | `extension(T x) { this[...] }` | Add instance indexers (get/set/ref-returning) to types you do not own |
| **Labeled `break` and `continue`** | GA | `label: for/switch`, `IDE0410` | Cleanly exit or advance enclosing loops/switches without boolean flags or `goto` |
| **Non-virtual static interface members** | GA | `static` in `interface` | Use non-virtual static helpers in interfaces on older runtimes without DIM support |
| **Memory safety redesign** | Preview | `safe`, `unsafe(expr)`, `MemorySafetyRulesAttribute` | Shift `unsafe` from pointer syntax to a caller-audited contract (`requires-unsafe`) |

---

## Architectural Decision Rules

### When to use `union` vs. `closed` vs. ordinary `interface`
- **Use `union`** when composing **unrelated existing types** without shared base state or inheritance (e.g., `QuoteOutcome(PricingResult, ValidationError, NotFound)`).
- **Use custom `[Union]` struct** with `HasValue` + `TryGetValue` on hot paths storing value types (`int`, `decimal`, `bool`) to **avoid boxing**.
- **Use `closed` class/record** when subtypes **legitimately share inheritance, fields, or virtual behavior** within a single assembly.
- **Use standard `interface` / open `abstract class`** when external assemblies must freely add new implementations without breaking consumer switches.

---

## 1. Union Types (`union`, `[Union]`, `IUnion`)

### Standard `union` Declaration
```csharp
public sealed record class ValidationError(string Field, string Message);
public sealed record class NotFound(string ResourceId);
public sealed record class PricingResult(decimal Total);

public union QuoteOutcome(PricingResult, ValidationError, NotFound);

// Implicit conversions from case types
QuoteOutcome outcome = new PricingResult(1250.50m);

// Exhaustive switch expression — no discard (_) arm required
string Format(QuoteOutcome result) => result switch
{
    PricingResult r   => $"Total: {r.Total}",
    ValidationError v => $"Invalid {v.Field}: {v.Message}",
    NotFound n        => $"Missing: {n.ResourceId}",
};
```

### Rules & Gotchas
- **Generated shape:** A `struct` annotated with `[Union]` implementing `IUnion`, containing a single `object?` field, a public `Value` property, and one public single-parameter constructor per case type.
- **Boxing trade-off:** Shorthand `union` declarations box value-type cases into `object?`.
- **No instance fields:** You may add methods/properties to a `union` body, but **no instance fields, auto-properties, or field-like events**.
- **No record semantics:** Does not synthesize equality, cloning, or deconstruction.
- **Nullability checks:**
  - `outcome is null` / `outcome is not null` checks the **contained `Value`**.
  - `{ }` checks the **union wrapper instance itself** (always true for non-nullable struct unions even when `Value` is `null`).

### Custom Non-Boxing Union Template
```csharp
using System.Runtime.CompilerServices;

[Union]
public readonly struct ScalarValue : IUnion
{
    private readonly byte _tag;
    private readonly int _intValue;
    private readonly decimal _decimalValue;

    public ScalarValue(int value)     { _tag = 1; _intValue = value; _decimalValue = 0; }
    public ScalarValue(decimal value) { _tag = 2; _intValue = 0; _decimalValue = value; }

    public object? Value => _tag switch
    {
        1 => _intValue,
        2 => _decimalValue,
        _ => null
    };

    // Non-boxing access pattern (accelerates is null & is T independently)
    public bool HasValue => _tag != 0;

    public bool TryGetValue(out int value)
    {
        value = _intValue;
        return _tag == 1;
    }

    public bool TryGetValue(out decimal value)
    {
        value = _decimalValue;
        return _tag == 2;
    }
}
```
- **Alternative provider pattern:** Implement nested `IUnionMembers` (`static Create(T)`, `Value`, optional `HasValue`/`TryGetValue`) to hide raw constructors or support generic unions.
- **`System.Text.Json` (.NET 11):**
  - Writes the active case value directly with no `$type` wrapper by default.
  - Use `[JsonUnion(TypeClassifier = typeof(JsonUnionTypeStructuralClassifier))]` to disambiguate multiple object cases by property names.
  - Subclass `JsonTypeClassifierFactory` for ambiguous non-object token kinds (e.g., `Guid` vs. `string`).

---

## 2. Closed Hierarchies (`closed`)

```csharp
public closed record class GateState;
public sealed record class Closed : GateState;
public sealed record class Open(float Percent) : GateState;
public record class Maintenance(string Reason) : GateState; // Open extension hatch

string Describe(GateState state) => state switch
{
    Closed => "closed",
    Open(var percent) => $"{percent}% open",
    Maintenance m => $"maintenance: {m.Reason}",
    // Exhaustive: no discard arm required
};
```

### Rules & Metadata
- **Implicitly `abstract`:** Cannot be combined with `abstract`, `sealed`, or `static`.
- **Not transitive:** Mark each direct subtype explicitly as `sealed` (end hierarchy), `closed` (continue exhaustive checking in same assembly), or unmarked (allow external derivation).
- **Generics:** Every type parameter on a direct derived class must appear in the base class specification.
- **Metadata emitted:** `[IsClosedType]` on the base class + `[CompilerFeatureRequired("ClosedClasses")]` on all constructors.
- **Serialization:** Enable automatic `$type` polymorphism via `[JsonPolymorphic(InferClosedTypePolymorphism = true)]` or `JsonSerializerOptions.InferClosedTypePolymorphism`.

---

## 3. Collection Expression Arguments (`[with(...), ...]`)

```csharp
string[] values = ["alpha", "beta", "gamma"];

// Constructor overload resolution (List<T> capacity)
List<string> names = [with(capacity: values.Length * 2), .. values];

// Comparer on HashSet<T>
HashSet<string> unique = [with(StringComparer.OrdinalIgnoreCase), "USD", "usd", "EUR"];

// Interface target type instantiating List<T> with capacity
IList<int> buffer = [with(capacity: 128), 1, 2, 3];

// Custom CollectionBuilder (extra args ALWAYS precede ReadOnlySpan<T>)
[CollectionBuilder(typeof(TagSetBuilder), nameof(TagSetBuilder.Create))]
public sealed class TagSet : IEnumerable<string> { /* ... */ }

internal static class TagSetBuilder
{
    internal static TagSet Create(ReadOnlySpan<string> items) => /* ... */;
    internal static TagSet Create(IEqualityComparer<string> comparer, ReadOnlySpan<string> items) => /* ... */;
}

TagSet tags = [with(StringComparer.OrdinalIgnoreCase), "net11", "csharp15"];
```

### Constraints & Pitfalls
- `with(...)` **must be the first element**; arguments evaluate strictly once, left-to-right, before any collection elements.
- **Not supported** for `T[]`, `Span<T>`, or `ReadOnlySpan<T>`.
- **No `dynamic` arguments** inside `with(...)`.
- Arguments inside `with(...)` **do not participate** in target-type overload resolution or generic type inference (`Use([with(10)])` causes `CS0411`).

---

## 4. Extension Indexers

```csharp
public static class SequenceExtensions
{
    extension<T>(IEnumerable<T> source)
    {
        public T this[int index] => source.ElementAt(index);
    }

    extension(int value)
    {
        public bool this[int bitIndex] => ((value >> bitIndex) & 1) != 0;
    }

    extension(ref PointMatrix matrix)
    {
        public double this[int row, int col]
        {
            get => matrix.Get(row, col);
            set => matrix.Set(row, col, value);
        }
    }
}
```

### Rules
- Requires a **named receiver** inside `extension(...)` (static extension blocks cannot declare indexers).
- Supports `get`/`set`, expression bodies, `ref`-returning accessors, `scoped` parameters, `[IndexerName]`, and multi-parameter indexers.
- Disallows `abstract`, `virtual`, `override`, `new`, `sealed`, `partial`, `protected`, and `init`. No `this` reference exists inside the body.
- Every type parameter on the `extension` block must appear in the combined receiver + indexer parameter list.

---

## 5. Labeled `break` and `continue`

```csharp
outer: for (int row = 0; row < grid.Height; row++)
{
    for (int column = 0; column < grid.Width; column++)
    {
        switch (grid[row, column].Kind)
        {
            case CellKind.Blocked:
                continue outer;
            case CellKind.Goal:
                break outer;
            default:
                break; // Exits switch only
        }
    }
}
```

### Rules & Tooling
- `break label;` targets any enclosing `for`, `foreach`, `while`, `do`, or `switch`.
- `continue label;` targets only enclosing loops (not `switch`).
- **Direct attachment required:** In `a: b: while (...)`, only `b` labels the loop.
- All intervening `finally` blocks run in innermost-to-outermost order. Cannot jump out of `finally`.
- **Analyzer `IDE0410`:** Configure via `csharp_style_prefer_labeled_jump_statements` in `.editorconfig`.

---

## 6. Non-Virtual Static Interface Members on Older Runtimes

```csharp
public interface ICurrencyScale
{
    public static decimal RoundAmount(decimal value, int decimals = 2)
        => decimal.Round(value, decimals, MidpointRounding.AwayFromZero);
}

decimal rounded = ICurrencyScale.RoundAmount(123.456m);
```
- Now works even on older runtimes without Default Interface Implementation (DIM) support.
- Still requires DIM-capable runtimes: instance default implementations, `static abstract` / `static virtual`, and `protected` interface modifiers.

---

## 7. Memory Safety Redesign (Preview Feature — Opt-In Only)

> **Governance Gate:** Do **not** enable `<LangVersion>preview</LangVersion>` or `<Features>$(Features);updated-memory-safety-rules</Features>` in production projects unless explicitly requested and approved.

### Opt-In `.csproj` Configuration
```xml
<PropertyGroup>
  <LangVersion>preview</LangVersion>
  <Features>$(Features);updated-memory-safety-rules</Features>
  <AllowUnsafeBlocks>true</AllowUnsafeBlocks>
</PropertyGroup>
```

### Key Shifts
- **Relaxed (no `unsafe` required):** Pointer type declarations (`int*`), address-of (`&x`), `fixed` statements, `stackalloc` to pointer, and `sizeof(T)` on unmanaged types.
- **Still require `unsafe`:** Indirection (`*p`), member access (`p->m`), element access (`p[i]`), function pointer invocation, fixed-size buffer access, uninitialized `stackalloc` to `Span<T>` under `[SkipLocalsInit]`.
- **`requires-unsafe` contract:** `unsafe` on a member signature no longer makes the body unsafe; it emits `[RequiresUnsafe]` to force callers to audit it. Wrap inner memory access in `unsafe { ... }` or `unsafe(expr)`.
- **New `safe` keyword:** Explicitly required on `extern` declarations (including `[LibraryImport]`) and instance fields inside `[StructLayout(LayoutKind.Explicit)]` / `[ExtendedLayout]` / nonzero `Pack` or `Size` types.

---

## Anti-Patterns & Common Mistakes

| Anti-Pattern | Fix |
| :--- | :--- |
| Using `union` for value types on hot allocation-free paths | Write a custom `[Union]` `readonly struct` with `HasValue` + `TryGetValue` |
| Leaving a `closed` subtype unmarked unintentionally | Explicitly mark direct subtypes `sealed` or `closed` unless external extension is intended |
| Using boolean exit flags or `goto` to break nested loops | Use labeled `break outer;` / `continue outer;` (`IDE0410`) |
| Placing `with(...)` after elements inside `[...]` | Always place `with(...)` as the very first element |
| Adding a discard (`_ =>`) arm to switches over `union` or `closed` types | Omit `_ =>` so the compiler catches newly added cases at build time |

---

## Upgrade & Breaking Changes Checklist (C# 14 → C# 15)

- [ ] Escape types named `closed` or `union` with `@closed` / `@union` where they conflict with contextual keywords.
- [ ] Escape methods named `with(...)` called as the first element of a collection expression using `[@with(...), ...]`.
- [ ] If enabling `preview` memory safety rules, check for `safe` type-name collisions.
- [ ] Verify minimal target frameworks supply `System.Runtime.InteropServices.InAttribute` (`CS0518` with tightened `ref readonly` metadata).
- [ ] Audit collection expressions for stricter ref-safety enforcement.

---

## Complementary .NET 11 Platform Capabilities

- **Runtime-native async** on `net11.0`.
- **IEEE 754 decimal floating-point:** `Decimal32`, `Decimal64`, `Decimal128`.
- **LINQ:** `FullJoin`, tuple-returning `Join` / `GroupJoin` overloads across `Enumerable`, `Queryable`, and `AsyncEnumerable`.
- **Async Validation:** `IAsyncValidatableObject`, `AsyncValidationAttribute`, `Validator.ValidateObjectAsync`, `IAsyncStartupValidator`.
- **Compression & Streams:** Built-in Zstandard (`System.IO.Compression`), `ReadOnlyMemoryStream`, `WritableMemoryStream`, `ReadOnlySequenceStream`, `StringStream`, and JSON Lines (`SerializeAsyncEnumerable`).
- **EF Core 11:** `UseSqlServer` defaults to compatibility level `160`.
