---
name: dotnet-advanced-runtime-patterns
title: ".NET Advanced Runtime Patterns"
description: "High-throughput .NET 11 runtime, memory, pooling, SIMD vectorization, and Native AOT patterns. USE FOR: zero-allocation Span<T> and Memory<T> processing, ArrayPool<T> and MemoryPool<T> buffer management, bounded stackalloc, SIMD/TensorPrimitives and Vector128/256/512 cross-lane operations, Native AOT and trimming readiness, ZstandardStream and streamless compression, and System.IO.Pipelines. DO NOT USE FOR: ordinary CRUD scaffolding or UI layout changes."
license: MIT
metadata:
  version: "1.0.0"
  target_framework: "net11.0"
  language_version: "15.0"
  pillar: "dotnet-advanced"
  category: "dotnet-advanced"
  signal: "High-throughput .NET 11 runtime patterns: zero-allocation Span<T>/Memory<T>, bounded stackalloc, ArrayPool<T>/MemoryPool<T>, SIMD/vectorization, Native AOT readiness, ZstandardStream, System.IO.Pipelines"
---

# Advanced .NET 11 Runtime, Zero-Allocation, SIMD & Native AOT Governance

Use this skill alongside the companion skills in [plugins/dotnet-advanced](../../plugins/dotnet-advanced/README.md) ([vectorization](../../plugins/dotnet-advanced/skills/vectorization/SKILL.md), [dotnet-pinvoke](../../plugins/dotnet-advanced/skills/dotnet-pinvoke/SKILL.md), [csharp-scripts](../../plugins/dotnet-advanced/skills/csharp-scripts/SKILL.md), [nuget-trusted-publishing](../../plugins/dotnet-advanced/skills/nuget-trusted-publishing/SKILL.md)), [dotnet-aot-compat](../../plugins/dotnet-upgrade/skills/dotnet-aot-compat/SKILL.md), and [analyzing-dotnet-performance](../../plugins/dotnet-diag/skills/analyzing-dotnet-performance/SKILL.md).

---

## 1. Zero-Allocation `Span<T>`, `ReadOnlySpan<T>` & `Memory<T>` Rules

### 1.1 Choosing Between `Span<T>` and `Memory<T>`
* **MUST** use `ReadOnlySpan<T>` / `Span<T>` for synchronous hot-path slicing, parsing, UTF-8 validation (`Utf8.IsValid`, `Utf8.IndexOfInvalidSubsequence`), and formatting (`ISpanFormattable`, `IUtf8SpanFormattable`, `INumberBase<T>.TryParsePartial`).
* **MUST** use `ReadOnlyMemory<T>` / `Memory<T>` when buffer ownership or slices must cross `async`/`await` suspension points or be stored on heap types.
* **MUST** respect C# 15's tightened `declaration-block` safe-context rule for `Span<T>` collection expressions (`Span<int> values = [1, 2, 3];` cannot escape its declaring block).

```csharp
using System.Buffers.Text;
using System.Globalization;
using System.Numerics;

public static bool TryParseMetricLine(
    ReadOnlySpan<char> line,
    out ReadOnlySpan<char> metricName,
    out decimal metricValue)
{
    metricName = default;
    metricValue = default;

    int separator = line.IndexOf(':');
    if (separator <= 0)
    {
        return false;
    }

    metricName = line[..separator].Trim();
    ReadOnlySpan<char> remainder = line[(separator + 1)..].TrimStart();

    // .NET 11 INumberBase<T>.TryParsePartial parses without substring allocation
    return decimal.TryParsePartial(
        remainder,
        NumberStyles.Number,
        CultureInfo.InvariantCulture,
        out metricValue,
        out _);
}
```

### 1.2 Zero-Copy Stream Adapters & `System.IO.Pipelines`
* **MUST** wrap existing memory buffers with `.NET 11` `ReadOnlyMemoryStream`, `WritableMemoryStream`, `ReadOnlySequenceStream`, or `StringStream` rather than copying into `new MemoryStream(buffer.ToArray())`.
* **SHOULD** use `Utf8JsonWriter.Reset(streamOrBufferWriter, options)` in .NET 11 to reuse writers across payloads without reallocating writer state.
* **SHOULD** stream `IAsyncEnumerable<T>` payloads directly to `PipeWriter` or `Stream` using `.NET 11` `JsonSerializer.SerializeAsyncEnumerable(..., topLevelValues: true)` for zero-buffering JSON Lines (JSONL) output.

---

## 2. Pooling, `stackalloc` & Buffer Ownership Discipline

### 2.1 Bounded `stackalloc` Rules
* **MUST** keep `stackalloc` outside loops (`CA2014`) and enforce a strict compile-time upper bound (`<= 512` bytes).
* **MUST** fall back to `ArrayPool<T>.Shared` when the required byte/element count exceeds the stack threshold.

### 2.2 `ArrayPool<T>.Shared` & `MemoryPool<T>.Shared` Rules
* **MUST** return rented buffers in a `finally` block so exceptions never leak pooled arrays.
* **MUST** slice the rented array to the exact requested length (`rented.AsSpan(0, requestedLength)`) because `Rent` returns an array of *at least* the requested size.
* **MUST** set `clearArray: true` when returning buffers that held reference types, credentials, tokens, or customer PII.
* **MUST NOT** touch a rented array or pass a `Memory<T>` slice of it to background work after `Return` is called.

```csharp
using System.Buffers;
using System.IO.Compression;

public static int CompressPayloadToSpan(ReadOnlySpan<byte> source, Span<byte> destination)
{
    using var encoder = new ZstandardEncoder();
    OperationStatus status = encoder.Compress(
        source,
        destination,
        out int consumed,
        out int written,
        isFinalBlock: true);

    if (status != OperationStatus.Done || consumed != source.Length)
    {
        throw new InvalidOperationException($"Compression incomplete: {status}");
    }

    return written;
}

public static byte[] TransformWithPool(ReadOnlySpan<byte> input, bool isSensitive)
{
    const int StackThreshold = 256;
    byte[]? rented = null;
    Span<byte> scratch = input.Length <= StackThreshold
        ? stackalloc byte[StackThreshold]
        : (rented = ArrayPool<byte>.Shared.Rent(input.Length));

    try
    {
        Span<byte> workBuffer = scratch[..input.Length];
        input.CopyTo(workBuffer);
        workBuffer.Reverse();
        return workBuffer.ToArray();
    }
    finally
    {
        if (rented is not null)
        {
            ArrayPool<byte>.Shared.Return(rented, clearArray: isSensitive);
        }
    }
}
```

---

## 3. SIMD & Vectorization Governance (.NET 11)

Before writing custom SIMD loops, follow [vectorization](../../plugins/dotnet-advanced/skills/vectorization/SKILL.md):

1. **Prefer High-Level Accelerated Primitives First**:
   - Check `System.Numerics.Tensors.TensorPrimitives`, `MemoryExtensions` (`IndexOfAny`, `SequenceEqual`, `Contains`), and `SearchValues<T>` before writing manual vector loops.
   - Note the `.NET 11` `System.Numerics.Tensors` compatibility rule: tensor operations validate storage layout and reject unsupported overlapping source/destination buffers.
2. **Portable Fixed-Width Vector Loops (`Vector128<T>` / `Vector256<T>` / `Vector512<T>`)**:
   - Start with `Vector128<T>` plus a verified scalar contract. Add wider `Vector256<T>` or `Vector512<T>` paths only when BenchmarkDotNet measurements justify them.
   - Use `.NET 11` cross-lane vector operations (`CreateGeometricSequence`, `CreateAlternatingSequence`, `CreateHarmonicSequence`, `Zip`, `ZipLower`, `ZipUpper`, `Unzip`, `UnzipEven`, `UnzipOdd`, `Concat*`, `Reverse`) instead of platform-specific shuffle intrinsics when portable lane rearrangement suffices.
   - Verify empty inputs, `Count - 1`, `Count`, `Count + 1`, tail handling, and `NaN`/`-0.0` semantics against the scalar baseline.

---

## 4. Native AOT & Trimming Compatibility

Follow [dotnet-aot-compat](../../plugins/dotnet-upgrade/skills/dotnet-aot-compat/SKILL.md) and enforce these rules on AOT-targeted or library projects:

1. **Enable Static Trim & AOT Analyzers**:
   - Set `<IsAotCompatible>true</IsAotCompatible>` in `.csproj` / `Directory.Build.props` for `net8.0+` / `net11.0` libraries and services.
   - **NEVER** suppress `IL2026`, `IL2067`, `IL2070`, `IL2072`, or `IL3050` with `#pragma warning disable` or `[UnconditionalSuppressMessage]`.
2. **Source-Generated Serialization, Logging & Options**:
   - Use `JsonSerializerContext` (`[JsonSerializable]`) for all JSON contracts; for C# 15 `closed` hierarchies set `[JsonSourceGenerationOptions(InferClosedTypePolymorphism = true)]`.
   - Note that F# discriminated-union JSON support in .NET 11 is reflection-only, whereas **C# 15 `union` types** are supported by the `System.Text.Json` source generator.
   - Use `[LoggerMessage]` partial methods (including `.NET 11` generic `[LoggerMessage]` methods with value-type/enum constraints to eliminate boxing) and `[OptionsValidator]` source generation.
   - Use `[LibraryImport]` instead of `[DllImport]` for native interop (see [dotnet-pinvoke](../../plugins/dotnet-advanced/skills/dotnet-pinvoke/SKILL.md)).

---

## 5. Verification Checklist for Advanced .NET Changes

- [ ] **No Stackalloc in Loops**: `stackalloc` is outside loops and bounded (`<= 512` bytes).
- [ ] **Pool Safety**: Every `ArrayPool<T>.Shared.Rent` has a matching `Return` inside `finally`, sliced to exact length, with `clearArray: true` when holding references or secrets.
- [ ] **Zero-Copy Streams**: Uses `ReadOnlyMemoryStream`, `WritableMemoryStream`, `ReadOnlySequenceStream`, or `StringStream` instead of `MemoryStream(span.ToArray())`.
- [ ] **SIMD Contract Equivalence**: Any vectorized loop uses `TensorPrimitives` or `Vector128<T>+` with verified tail/remainder handling and scalar equivalence tests.
- [ ] **AOT Cleanliness**: Zero `IL2xxx`/`IL3xxx` warnings; uses `JsonSerializerContext`, `[LoggerMessage]`, and `[LibraryImport]`.
