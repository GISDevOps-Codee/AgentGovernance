---
name: dotnet-security-code-audit
title: ".NET Security & Vulnerability Code Audit"
description: "Defensive .NET 11 code audit, OWASP Top 10 security review, NuGet CVE vulnerability scanning, and static analyzer governance. USE FOR: auditing .NET code for OWASP Top 10 vulnerabilities, SQL injection and raw SQL parameterization, insecure deserialization and TypeNameHandling/polymorphic JSON safety, hardcoded secrets and credentials, SSRF prevention, missing authorization policies, running dotnet list package --vulnerable --include-transitive, and enforcing CAxxxx and Sxxxx static security analyzers. DO NOT USE FOR: offensive exploitation, penetration testing against live systems, or non-.NET codebases."
license: MIT
metadata:
  version: "1.0.0"
  target_framework: "net11.0"
  language_version: "15.0"
  pillar: "security-code-audit"
  category: "dotnet"
  signal: "Code audit and vulnerability scanning: OWASP Top 10 for .NET, SQL injection parameterization, safe JSON/polymorphic deserialization, secret scanning, SSRF, authorization policies, dotnet list package --vulnerable --include-transitive, CAxxxx/Sxxxx analyzers"
---

# .NET 11 Code Audit, OWASP Top 10 & Vulnerability Scanning Governance

You are performing a defensive security audit and static analysis verification of a **.NET** codebase. Apply every check below during code generation, refactoring, and review.

---

## 1. OWASP Top 10 Mapping for .NET 11 Applications

| OWASP Category | Mandatory .NET 11 Governance Control |
|---|---|
| **A01: Broken Access Control** | Enforce `FallbackPolicy` (`RequireAuthenticatedUser`), explicit `.RequireAuthorization("Policy")`, and resource/tenant-level `IAuthorizationService.AuthorizeAsync` checks to prevent BOLA/IDOR. |
| **A02: Cryptographic Failures** | Use TLS 1.3 / OS defaults, `RandomNumberGenerator`, `X25519DiffieHellman`, `AesGcm`, `Aes.EncryptKeyWrapPadded`, and `.NET 11` `CryptographicOperations.FixedTimeEquals`. Ban `MD5`, `SHA1`, `DES`, `RC2`, and `Random` for security tokens (`CA5350`, `CA5351`, `CA5394`). |
| **A03: Injection (SQL, Command, LDAP, XXE)** | Parameterize all SQL (`FromSql`, `ExecuteSql`, `DbParameter`); ban string-concatenated `FromSqlRaw($"...")`; pass argument arrays to `.NET 11` `Process.RunAndCaptureTextAsync("tool", [arg1, arg2])` with `UseShellExecute = false`; disable DTD/XXE (`DtdProcessing.Prohibit`, `XmlResolver = null`). |
| **A04: Insecure Design** | Model domain invariants in aggregates and C# 15 `union` / `closed` types; enforce rate limiting (`AddRateLimiter`), request size limits, and idempotency keys on state-mutating operations. |
| **A05: Security Misconfiguration** | Use `AddProblemDetails()` without stack-trace exposure in production, explicit CORS origin allowlists (`S5122`), HTTPS redirection + HSTS, and `[ConfigurationIgnore]` on computed option properties. |
| **A06: Vulnerable & Outdated Components** | Enable `<NuGetAudit>true</NuGetAudit>`, `<NuGetAuditMode>all</NuGetAuditMode>`, `<NuGetAuditLevel>low</NuGetAuditLevel>`, and run `dotnet list package --vulnerable --include-transitive`. |
| **A07: Identification & Authentication Failures** | Validate JWT issuer, audience, signature, and lifetime (`ClockSkew` <= 1 min); compare secrets in constant time with `CryptographicOperations.FixedTimeEquals`. |
| **A08: Software & Data Integrity Failures** | Ban `BinaryFormatter` and `TypeNameHandling != None`; restrict polymorphic JSON to C# 15 `closed` hierarchies (`InferClosedTypePolymorphism = true`) or explicit `[JsonDerivedType]` allowlists; verify ZIP CRC32 (automatic in .NET 11 `ZipArchive`). |
| **A09: Security Logging & Monitoring Failures** | Log security events via structured `[LoggerMessage]` without logging passwords, tokens, connection strings, or raw PII; enable OpenTelemetry tracing (`AddTracing`). |
| **A10: Server-Side Request Forgery (SSRF)** | Validate outbound URIs against an HTTPS scheme and host allowlist, disable automatic redirects to untrusted hosts (`AllowAutoRedirect = false`), and block loopback/link-local/RFC 1918/metadata IPs in `SocketsHttpHandler.ConnectCallback` (`S5144`). |

---

## 2. SQL Injection & Raw SQL Parameterization Rules (`CA2100`, `S2077`, `S3649`)

1. **EF Core Parameterized Interpolation Only**:
   - **MUST** use `context.Entities.FromSql($"SELECT ... WHERE Id = {id}")`, `context.Database.SqlQuery<T>($"...")`, or `context.Database.ExecuteSqlAsync($"...", ct)`, which accept `FormattableString` and convert interpolated values into `DbParameter` instances automatically.
   - **MUST NOT** pass interpolated or concatenated strings to `FromSqlRaw`, `SqlQueryRaw`, or `ExecuteSqlRaw` (`FromSqlRaw($"... {userInput}")` is a critical SQL injection vulnerability).
2. **ADO.NET / Dapper Parameterization & Identifier Allowlisting**:
   - Bind all values through typed `DbParameter` objects (with explicit `DbType` and `Size` for strings).
   - SQL parameters cannot bind table names, column names, or `ORDER BY` directions; map dynamic sort/column inputs through an exhaustive `switch` expression returning compile-time constant string literals.

```csharp
// VULNERABLE (Forbidden): String interpolation inside FromSqlRaw or dynamic ORDER BY
// dbContext.Orders.FromSqlRaw($"SELECT * FROM Orders WHERE CustomerCode = '{code}' ORDER BY {sortColumn}");

// SAFE (.NET 11 / C# 15): Parameterized FormattableString + constant allowlist switch
public static string ResolveSafeSortColumn(OrderSortField field) => field switch
{
    OrderSortField.CreatedAt => "CreatedAtUtc",
    OrderSortField.TotalAmount => "TotalAmount",
    OrderSortField.Status => "StatusCode"
};
```

---

## 3. Safe Serialization & Polymorphic JSON Rules (`CA2300`–`CA2330`)

1. **Forbidden Deserializers**:
   - **NEVER** use `BinaryFormatter`, `SoapFormatter`, `NetDataContractSerializer`, `LosFormatter`, `ObjectStateFormatter`, or `JavaScriptSerializer`.
   - **NEVER** configure `Newtonsoft.Json` with `TypeNameHandling.Objects`, `Arrays`, `Auto`, or `All` (`CA2326`), and never set a custom `SerializationBinder` that resolves arbitrary type names from untrusted payloads.
2. **Hardened `System.Text.Json` in .NET 11**:
   - Set `AllowDuplicateProperties = false`, `NumberHandling = JsonNumberHandling.Strict`, and `MaxDepth = 32` on untrusted input boundaries.
   - Use C# 15 `closed` hierarchies with `[JsonPolymorphic(InferClosedTypePolymorphism = true)]` or explicit `[JsonDerivedType]` attributes on sealed/closed types only—never deserialize into `object` or open interface hierarchies from untrusted callers.
   - For C# 15 `union` types with multiple object cases, use `[JsonUnion(TypeClassifier = typeof(JsonUnionTypeStructuralClassifier))]` or a bounded `JsonTypeClassifierFactory`.

---

## 4. Secrets, Credentials & Constant-Time Cryptography (`S2068`, `CA5350`–`CA5405`)

1. **Zero Hardcoded Secrets**:
   - Scan source files, `appsettings*.json`, `.http` files, and tests for connection string passwords (`Password=`, `Pwd=`), API keys, bearer tokens, private keys (`-----BEGIN`), and SAS tokens.
   - Load secrets from Azure Key Vault, environment variables, or workload identity / OIDC (`DefaultAzureCredential`, `NuGet/login@v1`), and use `dotnet user-secrets` only for local development.
   - Decorate derived/computed secret properties on options classes with `.NET 11` `[ConfigurationIgnore]`.
2. **Constant-Time Secret Verification**:
   - **MUST** use `CryptographicOperations.FixedTimeEquals(leftSpan, rightSpan)` (or the `.NET 11` single-byte overload `CryptographicOperations.FixedTimeEquals(span, expectedByte)`) when comparing HMACs, webhook signatures, API keys, or reset tokens—never `==` or `string.Equals`.

---

## 5. SSRF & Outbound HTTP Hardening (`S5144`)

When making outbound `HttpClient` requests that incorporate any caller-influenced URI path, query, or host:

1. **Validate Scheme and Host Against an Allowlist**:
   - Parse with `Uri.TryCreate(input, UriKind.Absolute, out Uri? uri)` and enforce `uri.Scheme == Uri.UriSchemeHttps` and `AllowedHosts.Contains(uri.IdnHost)` (using `FrozenSet<string>` with `StringComparer.OrdinalIgnoreCase`).
   - Construct outbound paths using relative `Uri` templates or `Uri.EscapeDataString(segment)` so `..` or `@` authority injection cannot redirect the request.
2. **Configure `SocketsHttpHandler` Against Redirects & Private Networks**:
   - Set `AllowAutoRedirect = false` on clients that fetch user-supplied or webhook URLs.
   - Reject loopback (`IPAddress.IsLoopback`), link-local (`169.254.0.0/16`, `fe80::/10`), and RFC 1918 private addresses inside `SocketsHttpHandler.ConnectCallback` after DNS resolution to prevent DNS rebinding attacks.

```csharp
public static bool IsPublicRoutableIp(IPAddress address)
{
    if (IPAddress.IsLoopback(address) || address.IsIPv6LinkLocal || address.IsIPv6SiteLocal)
    {
        return false;
    }

    if (address.IsIPv4MappedToIPv6)
    {
        address = address.MapToIPv4();
    }

    if (address.AddressFamily == System.Net.Sockets.AddressFamily.InterNetwork)
    {
        Span<byte> octets = stackalloc byte[4];
        address.TryWriteBytes(octets, out _);
        return !(octets[0] == 10
            || (octets[0] == 172 && octets[1] is >= 16 and <= 31)
            || (octets[0] == 192 && octets[1] == 168)
            || (octets[0] == 169 && octets[1] == 254)
            || octets[0] == 127);
    }

    return true;
}
```

---

## 6. Authorization Policies & Tenant Isolation

* **MUST** configure a global `FallbackPolicy` requiring authenticated users unless an endpoint is explicitly marked `.AllowAnonymous()`.
* **MUST** enforce named authorization policies (`.RequireAuthorization("PolicyName")` or `[Authorize(Policy = "PolicyName")]`) on every controller/route group.
* **MUST** verify tenant/owner scoping inside application handlers or read repositories (`WHERE TenantId = @currentTenantId AND Id = @resourceId`) so an authenticated user cannot read or mutate another tenant's records (BOLA/IDOR).

---

## 7. NuGet CVE & Static Security Analyzer Audit Workflow

Whenever executing a full governance audit (`Yes` on `.NET` edits), run and report the following checks:

### 7.1 NuGet Vulnerability & Outdated Package Scan
1. Ensure `Directory.Build.props` enables build-time NuGet auditing:
   ```xml
   <PropertyGroup>
     <NuGetAudit>true</NuGetAudit>
     <NuGetAuditMode>all</NuGetAuditMode>
     <NuGetAuditLevel>low</NuGetAuditLevel>
   </PropertyGroup>
   ```
2. Run the CLI vulnerability and staleness checks against the solution or project:
   ```bash
   dotnet list package --vulnerable --include-transitive
   dotnet list package --outdated
   ```
3. Report every direct or transitive advisory (Package ID, resolved version, severity, advisory URL, and lowest non-vulnerable GA version). If a package feed is unreachable offline, report the scan status as **unverified (feed unreachable)** rather than claiming zero vulnerabilities.

### 7.2 Static Security Analyzers (`CAxxxx` & `Sxxxx`)
Ensure `<AnalysisLevel>latest-all</AnalysisLevel>` and `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>` are enabled and audit for zero violations across these high-priority security diagnostics:

| Rule ID | Category | Defect Detected |
|---|---|---|
| `CA2100` | SQL Security | Review SQL queries for security vulnerabilities (string concatenation in command text) |
| `CA2300`–`CA2330` | Deserialization | Insecure deserializers (`BinaryFormatter`, `NetDataContractSerializer`, `TypeNameHandling`) |
| `CA3001`–`CA3012` | Injection / XXE | SQL, XSS, LDAP, XPath, XML DTD/XXE, regex, and open-redirect injection risks |
| `CA5350`–`CA5351` | Cryptography | Weak cryptographic algorithms (`MD5`, `SHA1`, `DES`, `3DES`, `RC2`) |
| `CA5359`–`CA5361` | TLS / Certificates | Disabled certificate validation (`ServerCertificateCustomValidationCallback => true`) |
| `CA5386` / `CA5397` | TLS Protocol | Hardcoded or deprecated `SecurityProtocolType` (`Ssl3`, `Tls`, `Tls11`) |
| `CA5394` | Randomness | Using insecure `System.Random` for security-sensitive values |
| `S2068` | Secrets | Hardcoded credentials, passwords, or API keys in source code |
| `S2077` / `S3649` | SQL Injection | Unparameterized or dynamically formatted SQL queries |
| `S4423` | Transport Security | Weak TLS protocol versions enabled |
| `S5122` | CORS | Permissive Cross-Origin Resource Sharing (`AllowAnyOrigin`) |
| `S5144` | SSRF | Server-side request to unvalidated user-controlled URI |

---

## 8. Mandatory Security Audit Summary Template

After completing a governed `.NET` edit (`Yes`), include a concise **Security & Governance Audit Summary** covering:
- **NuGet Vulnerability Status**: Output of `dotnet list package --vulnerable --include-transitive` (and any preview/outdated packages flagged).
- **OWASP & Analyzer Checks**: Confirmation of SQL parameterization, DTO/JSON polymorphism safety, authorization policy enforcement, secret hygiene, and `CAxxxx`/`Sxxxx` analyzer cleanliness.
- **Architecture & Runtime Guardrails**: Confirmation that `IUnitOfWork`/Repository boundaries, C# 15 exhaustive unions/closed types, and zero-allocation/pooling rules were preserved.
