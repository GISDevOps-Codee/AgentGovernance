---
name: shared-foundation-governance
title: "Shared Foundation Governance"
description: "Mandatory SharedFoundation v4.0.1 (.NET 11 / C# 15) architectural governance, Clean Architecture boundaries, IUnitOfWork, IGenericRepository<T>, IRawSqlExecutor, MediatR CQRS behaviors, GlobalExceptionMiddleware, messaging, caching, spatial/GIS, Okta/SignalR, and OpenAPI isolation. USE FOR: starting, creating, migrating, refactoring, or reviewing any .NET project or microservice; enforcing SharedFoundation 4.0.1 (Shared.Foundation) contracts, strict DbContext prohibition in Application/API layers, IUnitOfWork and IGenericRepository<T> patterns, parameterized IRawSqlExecutor/IQueryProvider SQL, MediatR 15 pipeline behaviors, AutoMapper 17, MassTransit 8.5.12 IMessageBus, AddBuildingBlocksSpatial WGS 84 spatial value objects, GlobalExceptionMiddleware, Redis caching, Okta/SignalR auth, Aspose.Cells 23.5.0 licensing, and OpenAPI/ContractGate isolation with C# 15 and .NET 11. DO NOT USE FOR: non-.NET frontend-only Angular/TypeScript or pure Python repositories without .NET projects."
alwaysApply: true
license: MIT
metadata:
  version: "4.0.1"
  foundation_version: "4.0.1"
  target_framework: "net11.0"
  language_version: "15.0"
  mandatory: "true"
  pillar: "shared-foundation-core"
  category: "dotnet"
  signal: "MANDATORY on all .NET project starts/edits: SharedFoundation 4.0.1 (net11.0 / C# 15) Clean Architecture, IUnitOfWork, IGenericRepository<T>, zero direct DbContext in Application/API, IRawSqlExecutor/IQueryProvider, MediatR 15 behaviors, GlobalExceptionMiddleware, MassTransit 8.5.12 IMessageBus, AddBuildingBlocksSpatial, Redis, Okta/SignalR, Aspose 23.5.0"
---

# `SharedFoundation` (`Shared.Foundation`) v4.0.1 Unified Architectural Governance (`.NET 11` & `C# 15`)

After skill selection, consult the [User Guide](references/USAGE_GUIDE.md) and [Project Overview](references/PROJECT_OVERVIEW.md). Their [package version](references/version.yml) is tracked separately from the reviewed architecture rules below.

> **MANDATORY PROJECT-START GOVERNANCE RULE:**
> This skill is **mandatory and locked (`alwaysApply: true`)** whenever an agent starts working on, creates, migrates, refactors, or reviews any `.NET` project or microservice. Whenever a generic coding pattern or optional skill recommendation conflicts with an original `Shared.Foundation` contract or boundary defined in Section 1, **the `Shared.Foundation` architectural rule strictly takes precedence** while using modern `.NET 11` (`net11.0`) and `C# 15` (`LangVersion` `15.0`) syntax and runtime optimizations.

---

## 1. Preserved `Shared.Foundation` Core Architecture & Abstractions (Non-Negotiable)

### 1.1 NuGet Package & Target Framework Baseline (`v4.0.1` on `net11.0`)
1. **Required Package Baseline**:
   - Consuming `.NET 11` services MUST target `<TargetFramework>net11.0</TargetFramework>` with `<LangVersion>15.0</LangVersion>`, `<Nullable>enable</Nullable>`, `<ImplicitUsings>enable</ImplicitUsings>`, and reference `SharedFoundation` version **`4.0.1`** (root C# namespace remains `Shared.Foundation`):
     ```xml
     <PackageReference Include="SharedFoundation" Version="4.0.1" />
     ```
   - Services that remain on `net10.0` MUST stay on `Shared.Foundation` `2.x` (`2.0.8`) until explicitly migrated to `net11.0` (see [migrate-dotnet10-to-dotnet11](../../plugins/dotnet-upgrade/skills/migrate-dotnet10-to-dotnet11/SKILL.md)). When upgrading from `<= 4.0.0`, replace `Include="Shared.Foundation"` with `Include="SharedFoundation"` and map `SharedFoundation*` to the GitHub Packages feed in `nuget.config`.
   - When modifying `Shared.Foundation` itself (`BuildingBlocks`), keep all public APIs backward compatible (or bump the major version with explicit PR notice), update centralized `<Version>` in `Directory.Build.props`, document the release in `README.md` / `docs/UserGuide.md` / `docs/ProjectOverview.md`, keep namespace imports in `GlobalUsings.cs`, and add/update `TUnit` tests in `Shared.Foundation.Tests`.
2. **Aligned Transitive & Vendor Package Versions (`SharedFoundation` `4.0.1`)**:
   - **Persistence & SQL**: `Microsoft.EntityFrameworkCore` / `.Relational` / `.SqlServer` / `.SqlServer.NetTopologySuite` `11.0.0`, `Microsoft.Data.SqlClient` `7.1.2` (for Microsoft Entra SQL authentication on SqlClient 7, explicitly review `Microsoft.Data.SqlClient.Extensions.Azure`).
   - **Spatial / GIS (Opt-In)**: `NetTopologySuite` `2.6.0`, `NetTopologySuite.IO.GeoJSON4STJ` `4.0.0`, `ProjNET` `2.1.0`.
   - **CQRS, Validation & Mapping**: `MediatR` `15.0.0`, `AutoMapper` `17.0.0` (built-in DI—never reference deprecated `AutoMapper.Extensions.Microsoft.DependencyInjection`), `FluentValidation` `12.2.0`.
   - **Messaging & Cloud Identity**: `MassTransit` / `MassTransit.Azure.ServiceBus.Core` / `MassTransit.EntityFrameworkCore` `8.5.12` (Apache-2.0 open-source release; MassTransit 9.x requires a commercial Massient license), `Azure.Messaging.ServiceBus` `7.21.0`, `Azure.Identity` `1.21.0`.
   - **Caching, Real-Time & Security**: `StackExchange.Redis` `3.4.35`, `Microsoft.Azure.SignalR` `1.34.0`, `Microsoft.AspNetCore.SignalR.*` `11.0.0`, `Microsoft.AspNetCore.Authentication.JwtBearer` `11.0.0`, `System.IdentityModel.Tokens.Jwt` `8.23.0`, `MessagePack` `3.1.12`, `SkiaSharp` `4.157.0`, `System.Security.Cryptography.Pkcs` `11.0.0`.
   - **Excel (`Aspose.Cells`)**: Keep `Aspose.Cells` pinned at **`23.5.0`** to match the embedded `Aspose.Total.NET.lic` entitlement. Never edit, move, or delete `Shared.Foundation/Aspose.Total.NET.lic` or `Shared.Foundation/nupkg/GuidLine`.

### 1.2 Clean Architecture Layer Boundaries & Inward Dependency Rule
Dependencies MUST point strictly **inward**:
- **`Domain` (`*.Domain` / `Shared.Foundation.Domain`)**:
  - **Zero** external or infrastructure package dependencies.
  - Entities inherit from `BaseEntity` (`public int Id { get; set; }`) or `AuditableEntity` (`CreatedAt`, `CreatedBy`, `ModifiedAt`, `ModifiedBy`, `IsDeleted`, `DeletedAt`, `DeletedBy`) and implement `IEntity`, `IAuditableEntity`, or `ISoftDeletable` as appropriate.
  - Domain value objects inherit from `ValueObject` (or use immutable C# records where equality semantics match).
- **`Application` (`*.Application` / `Shared.Foundation.Application`)**:
  - Depends **only** on `Domain` (and `Shared.Foundation` abstractions).
  - **NEVER** references `*.Infrastructure`, `BaseDbContext`, concrete EF `DbContext` types, transport SDKs, or `Swashbuckle` / `AspNetCore` host types.
  - Owns CQRS commands/queries (`ICommand`, `ICommand<T>`, `IQuery<T>`), handlers (`ICommandHandler<...>`, `IQueryHandler<...>`), `FluentValidation` validators, DTOs (`BaseDto`, `AuditableDto`), AutoMapper profiles (`BaseAutoMapperProfile`), and service interfaces.
- **`Infrastructure` (`*.Infrastructure` / `Shared.Foundation.Infrastructure`)**:
  - Implements `Application` abstractions: `YourDbContext : BaseDbContext`, `GenericRepository<T>`, `UnitOfWork`, `RawSqlExecutor`, `QueryProvider`, `BulkInsertService`, `MassTransitMessageBus`, `RedisCacheService`, `AsposeExcelService`, `BaseNotificationHub`, and external HTTP/script adapters.
- **`Common` (`Shared.Foundation.Common`)**:
  - Cross-cutting exceptions, `GlobalExceptionMiddleware`, `ApplicationLogger<T>`, `Result` / `Result<T>` / `PagedResult<T>`, `CorsSettings`, `FoundationConstants`, and queryable/string/date extensions.
- **`API` / `Host` (`*.WebApi` / `*.Api` / Worker + `Shared.Foundation.Extensions`)**:
  - Thin composition root and transport layer (`Program.cs`, Controllers / Minimal APIs, SignalR Hubs, MassTransit consumer wiring). Contains **zero** domain/business logic; delegates work via `IMediator` or `Application` service interfaces.

### 1.3 Persistence, Repository (`IGenericRepository<T>`) & Unit of Work (`IUnitOfWork`)
1. **Absolute Prohibition Against Direct `DbContext` Usage Outside `Infrastructure`**:
   - **NEVER** inject `DbContext`, a service `YourDbContext`, or `DbSet<T>` into `Controllers`, Minimal API endpoints, SignalR `Hub` classes, HTTP `Middleware`, `ICommandHandler` / `IQueryHandler` classes, or `Application` services.
   - Service `DbContext` classes MUST live in `Infrastructure` and inherit from `BaseDbContext` (calling `base.OnModelCreating(modelBuilder)` to preserve `IAuditableEntity` audit population and `ISoftDeletable` global query filters).
2. **Canonical Repository Contract (`IGenericRepository<T>`)**:
   - Even when requirements casually say "`IRepository<T>`", the ground-truth `Shared.Foundation` interface is **`IGenericRepository<T>`** (`Shared.Foundation.Application.Interfaces.Repositories`), resolved through `_unitOfWork.Repository<T>()`:
     - Async reads: `GetByIdAsync(int id, ct)`, `GetAllAsync(ct)`, `FindAsync(predicate, ct)`, `FirstOrDefaultAsync(predicate, ct)`, `CountAsync(predicate, ct)`, `AnyAsync(predicate, ct)`.
     - Query composition: `GetQueryable()` (for `.Include(...)`, `.AsNoTracking()`, filtering, sorting, and `PagedResult<T>` projection inside `Application` handlers/services).
     - Async inserts: `AddAsync(entity, ct)`, `AddRangeAsync(entities, ct)`.
     - Synchronous state-tracker mutations: `Update(entity)`, `UpdateRange(entities)`, `Remove(entity)`, `RemoveRange(entities)` — **do not invent nonexistent `UpdateAsync` or `DeleteAsync` calls on `IGenericRepository<T>`**.
   - **NEVER** call `SaveChangesAsync()` inside individual repository helper methods; commit once per unit of work via `_unitOfWork.SaveChangesAsync(ct)`.
3. **Four `IUnitOfWork` Operating Modes**:
   - **Standard Scoped Persistence**: Register via `builder.Services.AddPersistence<YourDbContext>(builder.Configuration, "DefaultConnection")` (or `AddSharedFoundationWithPersistence<YourDbContext>(...)`), which configures `UseSharedFoundationSqlServer` (`Database:CommandTimeoutSeconds`, `Database:EnableRetryOnFailure`, `Database:MaxRetryCount`, `Database:MaxRetryDelaySeconds`).
   - **Isolated Parallel Scopes (`IUnitOfWorkFactory`)**: When running concurrent/parallel operations (e.g., multi-sheet workbook ingestion), inject `IUnitOfWorkFactory` and create an isolated scope per task:
     ```csharp
     await using var scope = _unitOfWorkFactory.Create();
     var uow = scope.UnitOfWork;
     await using var tx = await uow.BeginTransactionWithAdapterAsync(ct);
     await uow.Repository<SheetRow>().AddRangeAsync(rows, ct);
     await uow.SaveChangesAsync(ct);
     await tx.CommitAsync(ct);
     ```
   - **High-Performance Bulk Insert (`IBulkInsertService` via `IUnitOfWork.BulkInsert`)**: For high-volume insert-only workloads, use `_unitOfWork.BulkInsert.BulkInsertAsync(entities, new BulkInsertOptions { BatchSize = 10_000, TimeoutSeconds = 120, KeepIdentity = false }, ct)`. It uses `SqlBulkCopy` on SQL Server (with safe provider fallback), bypasses EF change tracking, auto-populates `CreatedAt` on `IAuditableEntity`, and joins the active UoW transaction without exposing `DbContext`.
   - **Database-Free Microservices (`AddNoOpUnitOfWork()`)**: For API-only, Azure Data Lake, Fabric Pipeline, or orchestration microservices with no database, register `builder.Services.AddNoOpUnitOfWork()`. `SaveChangesAsync()` returns `0`, transactions are safe no-ops, and `Repository<T>()` intentionally throws `InvalidOperationException` to prevent accidental DB access.
4. **Transaction Ownership & Cleanup Guarantees**:
   - **Automatic Command Transactions (`TransactionBehavior`)**: All `ICommand` / `ICommand<TResponse>` handlers run inside `_unitOfWork.ExecuteInTransactionAsync(...)` automatically unless the command implements `ISkipTransaction` (used for external-HTTP-only or non-transactional commands). **NEVER** manually start, commit, or roll back a transaction inside a handler already wrapped by `TransactionBehavior`.
   - **Adapter-Owned Manual Transactions (`BeginTransactionWithAdapterAsync`)**: Outside automatic command transactions, prefer `await using var tx = await _unitOfWork.BeginTransactionWithAdapterAsync(ct)`. The returned `IUnitOfWorkTransaction` (`UnitOfWorkTransactionAdapter`) **exclusively owns** `CommitAsync`, `RollbackAsync`, state properties (`IsActive`, `IsCommitted`, `IsRolledBack`), and auto-rollback on disposal—never complete an adapter transaction through `_unitOfWork.CommitTransactionAsync()`.
   - **Execution-Strategy Transactions (`ExecuteInTransactionAsync`)**: Reuses EF Core's retryable execution strategy, commits on success, rolls back on failure using `CancellationToken.None`, and always disposes the transaction. Primary operation/commit exceptions keep their original identity and stack trace; secondary rollback/disposal errors are recorded under `Exception.Data["Shared.Foundation.*Failure"]` for structured logging and are **never** silently suppressed by SQL error code or message text matching.

### 1.4 First-Class Raw SQL Execution (`IRawSqlExecutor` & `IQueryProvider`)
1. **Clean Architecture SQL Boundary**:
   - Execute all raw SQL exclusively via `_unitOfWork.RawSql` (`ExecuteNonQueryAsync`, `ExecuteQueryAsync<T>`, `ExecuteScalarAsync<T>`, `ExecuteByKeyAsync`, `ExecuteQueryByKeyAsync<T>`), which automatically participates in the current `IUnitOfWork` transaction alongside `Repository<T>()` and `BulkInsert`.
   - Register reusable queries (such as Medallion `Raw -> Bronze -> Silver` transformations, CTEs, `MERGE`, and window-function analytics) at startup via `builder.Services.AddQueryProvider(provider => provider.RegisterQuery("Domain.Layer.Action", sql))`.
2. **Mandatory SQL Parameterization**:
   - **ALWAYS** pass parameters via anonymous objects (`new { submissionId, userId }`), dictionaries, or `SqlParameter[]`.
   - **NEVER** concatenate or interpolate runtime values into SQL strings (`$"... {input}"` is strictly forbidden). Use `IGenericRepository<T>` for simple CRUD and change-tracked updates; reserve `RawSql` for set-based updates/deletes, Medallion layer transforms, CTEs, and server-side analytical queries.

### 1.5 Centralized DI Registration & Licensing (`AddSharedFoundation`)
1. **Single Unified Registration Call**:
   - Call `builder.Services.AddSharedFoundation(builder.Configuration, typeof(ApplicationAssemblyMarker).Assembly)` (or `AddSharedFoundationWithPersistence<YourDbContext>(...)`) **exactly once** per host.
   - **NEVER** add separate `builder.Services.AddMediatR(...)` or `builder.Services.AddAutoMapper(...)` registrations—standalone vendor helpers were removed in `2.0.0`, and duplicate registration breaks pipeline ordering and licensing.
   - Customize behavior switches via `SharedFoundationOptions` (`IncludeLoggingBehavior`, `IncludeCachingBehavior`, `IncludeValidationBehavior`, `IncludeIdempotencyBehavior`, `IncludeTransactionBehavior`, `RequireAsposeLicense`, `AsposeLicensePath`).
2. **Lucky Penny & Aspose License Hygiene**:
   - `AddSharedFoundation` resolves the Lucky Penny bundle key once from `LUCKYPENNY_LICENSE_KEY`, `LuckyPennyLicense:LicenseKey`, or `LuckyPennyLicense:SecretKey` (ignoring whitespace and the literal `"LUCKYPENNY_LICENSE_KEY"` placeholder), applies it to `MediatR` `15.0.0` and `AutoMapper` `17.0.0`, and suppresses `LuckyPennySoftware.MediatR.License` and `LuckyPennySoftware.AutoMapper.License` log categories so decoded license metadata never leaks.
   - **NEVER** read, hardcode, log, or commit real license keys in `appsettings*.json`, tests, or source files; DevOps injects `LUCKYPENNY_LICENSE_KEY` via Key Vault / Helm values.
   - `AddSharedFoundation` also registers licensed `IExcelService` (`AsposeExcelService`), resolving `ASPOSE_LICENSE_PATH` / `AsposeLicense:LicensePath` before the embedded `Aspose.Total.NET.lic`. Before release, validate with `RequireAsposeLicense = true` (or `ASPOSE_TEST_LICENSE_PATH` in tests) that exported `.xlsx` workbooks contain no evaluation watermark sheet.

### 1.6 MediatR CQRS Pipeline, Validation, Caching & Mapping
1. **Exact Pipeline Execution Order**:
   When all five shared behaviors are enabled (the default), every `IMediator.Send(...)` executes in this exact outer-to-inner order:
   1. `LoggingBehavior<,>` — Stopwatch timing and structured completion log in `finally` (without duplicating exception logs).
   2. `CachingBehavior<,>` — Redis read-through cache for `IQuery<T>` requests implementing `ICacheableQuery` (`CacheKey`, `CacheExpiration`).
   3. `ValidationBehavior<,>` — Executes all registered `FluentValidation` `IValidator<TRequest>` instances (`builder.Services.AddValidatorsFromAssemblyContaining<...>()`), throwing `Shared.Foundation.Common.Exceptions.ValidationException` on failure.
   4. `IdempotencyBehavior<,>` — Deduplicates commands implementing `IIdempotentCommand` (`IdempotencyKey`, `IdempotencyExpiration`, `IdempotencyFingerprint`) via `IIdempotencyStore`.
   5. `TransactionBehavior<,>` — Wraps `ICommand` / `ICommand<T>` in `IUnitOfWork.ExecuteInTransactionAsync` (bypassed for queries and `ISkipTransaction`).
   Register any service-specific `IPipelineBehavior<,>` **before** `AddSharedFoundation(...)` if it must wrap the shared pipeline.
2. **CQRS & DTO Discipline**:
   - Queries (`IQuery<TResponse>`) MUST be side-effect-free and return immutable DTOs (`BaseDto`, `AuditableDto`, `PagedResult<T>`) mapped via `BaseAutoMapperProfile` or SQL projection—**never** expose Domain entities directly from API endpoints.
   - Commands (`ICommand` / `ICommand<TResponse>`) mutate state and invalidate stale Redis keys via `ICacheService.RemoveAsync` / `RemoveByPatternAsync`.

### 1.7 Global Exception Handling, Results & Structured Logging
1. **Single Shared HTTP Exception Boundary**:
   - Register `builder.Services.AddSharedFoundationExceptionHandling(builder.Configuration)` (which also registers `IApplicationLogger<T>` and binds `GlobalExceptionHandlingOptions` from `ApiSettings:DetailedErrors`) and call `app.UseSharedFoundationExceptionHandling()` early in the middleware pipeline—**before** `UseAuthentication()`, `UseAuthorization()`, and endpoint mapping.
   - **Canonical JSON Error Contract**: `{ "traceId": "...", "status": 400, "title": "...", "errors": ["..."] }`.
   - **Canonical Status Mapping**:
     - `ValidationException` → `400 Bad Request` (`Validation Failed`)
     - `UnauthorizedAccessException` → `401 Unauthorized`
     - `ForbiddenException` → `403 Forbidden`
     - `NotFoundException` / `KeyNotFoundException` → `404 Not Found` (`Resource Not Found`)
     - `BusinessRuleException` / `DbUpdateConcurrencyException` / SQL `2601`, `2627`, `547` → `409 Conflict`
     - `DomainException` → `422 Unprocessable Entity` (`Domain Error`)
     - `OperationCanceledException` → `499 Request Cancelled`
     - Transient `SqlException` (`4060`, `1205`, `40197`, `40501`, `40613`, `49918`–`49920`, `10928`–`10929`, `40143`) → `503 Service Unavailable`
     - SQL timeout (`-2`) or `TimeoutException` → `504 Gateway Timeout`
     - Unhandled exceptions → `500 Internal Server Error` (generic `"An unexpected error occurred."` unless `ApiSettings:DetailedErrors` is `true` or environment is `Development`; stack traces and `Shared.Foundation.*Failure` metadata are logged in full via `IApplicationLogger` and **never** leaked in HTTP responses).
2. **No Redundant Catch/Log/Rethrow Wrappers**:
   - Do **NOT** wrap controllers, Minimal APIs, MediatR handlers, services, or repositories in `try { ... } catch (Exception ex) { _logger.LogError(...); throw; }`. Let unexpected exceptions bubble cleanly to `GlobalExceptionMiddleware`.
   - Use `Result`, `Result<T>`, and `PagedResult<T>` (`Shared.Foundation.Common.Results`) when modeling explicit operation outcomes or paginated query responses.

### 1.8 Caching, Messaging, Spatial / GIS, Auth, SignalR, CORS & Scripting
- **Redis Distributed Caching (`ICacheService` + `ICacheKeyBuilder`)**: Register via `AddRedisCache(builder.Configuration.GetSection("RedisOptions"))`. Keys are automatically namespaced as `{ProjectName}:{Environment}:{Key}`. Prefer `GetOrCreateAsync`, `GetManyAsync` / `SetManyAsync`, and `AbortOnConnectFail = false` for resilient degradation.
- **MassTransit Message Bus (`IMessageBus`)**: Register via `builder.Services.AddMessageBus(builder.Configuration, bus => { bus.AddConsumer<...>(); })` (backed by Apache-2.0 `MassTransit` `8.5.12`). Integration events inherit `IntegrationEvent` (`EventId`, `OccurredOnUtc`). Use `MessageBus:Transport = "AzureServiceBus"` for cloud (`FullyQualifiedNamespace` with Managed Identity) and local emulator (`ConnectionString` with `UseDevelopmentEmulator=true`); reserve `"InMemory"` **strictly for isolated automated tests**. `MessageBusOptions.ResolveQueueName` applies `EndpointPrefix` idempotently once.
- **Service-Owned Cross-Service Contracts**: Keep `SharedFoundation` vendor- and domain-neutral; define service-specific integration events and HTTP contracts (such as `DependencyNodeChangedV1` or domain V1 events) in the owning service's contracts assembly (`v4.0.0+` removed service-specific contracts from Foundation). Evolve cross-service contracts **additively only**; publish `V2` types for breaking schema changes.
- **Opt-In Spatial / GIS (`AddBuildingBlocksSpatial`)**: Register via `builder.Services.AddBuildingBlocksSpatial(builder.Configuration)` (with `"Database": { "UseNetTopologySuite": true }` when persisting spatial columns). Keep Domain value objects (`GeoPoint`, `GeoPolygon`, `BoundingBox` in `Shared.Foundation.Domain.ValueObjects.Spatial`) fixed to WGS 84 (SRID 4326) and free of `NetTopologySuite` types; execute distance/buffer/containment operations via `ISpatialService`, GeoJSON/WKT serialization via `IGeometrySerializer`, and database spatial queries through `_unitOfWork.Repository<T>().GetQueryable()` (`WhereIntersectsBoundingBox`, `WhereWithinDistance`, `WhereIntersects`, `WhereWithin`).
- **Okta, JWT, Identity, SignalR & CORS**:
  - Prefer `builder.Services.AddOktaAuthenticationAndAuthorization(builder.Configuration)` for Okta JWT validation, automatic scope policies (`[Authorize(Policy = "read")]` / `.RequireAuthorization("write")`), and SignalR WebSocket query-string token extraction. Optional ASP.NET Core Identity uses `IdentityDbContextBase<TUser>` + `AddIdentitySupport<TUser, TContext>()` and `IJwtTokenService` (`AddJwtAuthentication`).
  - SignalR hubs inherit `BaseNotificationHub` (paired with `IPresenceTracker` via `AddSignalRWithPresenceTracking(builder.Configuration)` supporting `SignalR:Provider` = `InMemory`, `Azure`, or `Redis`, using native `System.Text.Json`).
  - Configure CORS with `AddDynamicCors(builder.Configuration, "AppCorsPolicy")` and call `app.UseCors("AppCorsPolicy")` **before** routing/authentication (`AllowCredentials = true` is required for SignalR; never use `AddAllowAllCors` outside `Development`; expose `X-Trace-Id` when browser clients read correlation headers).
- **Excel (`IExcelService`) & Scripting (`IScriptExecutor`)**:
  - Always pass `Stream` instances to `IExcelService.ReadExcelAsync` / `WriteExcelAsync` (never couple business services to local disk paths).
  - Keep Python.NET / CPython / IronPython dependencies out of `Shared.Foundation`; implement `IScriptExecutor` in the dedicated scripting microservice and register `AddScriptingAbstractions()` (or `AddNoOpScriptExecutor()` in tests and non-executing services).

### 1.9 OpenAPI & Optional `SharedFoundation.ContractGate` Build/Runtime Isolation
- **Strict Dependency Isolation**: Production `SharedFoundation` (`Shared.Foundation`) MUST NEVER reference `Swashbuckle.AspNetCore.*` or `Microsoft.OpenApi`. Standard `.NET 11` consumers use `Microsoft.AspNetCore.OpenApi` (`11.0.0`, OpenAPI `3.2.0`). Where a repository also uses a companion `SharedFoundation.ContractGate` package (`AddSharedFoundationOktaSecurity`, `AddSharedFoundationNullableSchemas`, `TraceContextMiddleware`), keep it isolated from production Foundation binaries.
- **Conditional Consumer Wiring & Fail-Closed Guard (When `ContractGate` Is Used)**:
  - Gate companion ContractGate restoration behind `<EnableContractGate Condition="'$(EnableContractGate)' == ''">false</EnableContractGate>` and `TAPS_CONTRACT_GATE` in the WebAPI `.csproj` so QA, UAT, and Production container publishes exclude ContractGate binaries.
  - At runtime, guard `AddSharedFoundationContractGate(builder.Configuration, builder.Environment)` and `UseSharedFoundationContractGate(app.Environment)` (placed **before** `app.UseSharedFoundationExceptionHandling()`) with `ContractGateEnvironmentGuard.IsDevelopmentEnvironment(...)`, which fails closed outside `Development` / `dev`.

### 1.10 Summary of Forbidden Anti-Patterns

| Forbidden Anti-Pattern | Mandatory `SharedFoundation` v4.0.1 Pattern |
|---|---|
| Injecting `DbContext` / `YourDbContext` / `DbSet<T>` in Controllers, Minimal APIs, Hubs, or Handlers | Inject `IUnitOfWork` (or `IUnitOfWorkFactory` for parallel scopes) and use `_unitOfWork.Repository<T>()`, `.RawSql`, or `.BulkInsert` |
| Calling `AddMediatR(...)` or `AddAutoMapper(...)` manually alongside Foundation | Call `AddSharedFoundation(configuration, applicationAssemblies)` (or `AddSharedFoundationWithPersistence<TContext>`) once |
| String interpolation/concatenation in SQL (`$"SELECT ... {id}"`) | Parameterized `_unitOfWork.RawSql.Execute*Async(sql, new { id })` or registered `IQueryProvider` keys |
| Calling `SaveChangesAsync()` inside repository helper methods or committing inside `TransactionBehavior` | Let `TransactionBehavior` commit commands, or use `await using var tx = await _unitOfWork.BeginTransactionWithAdapterAsync(ct)` |
| Catch-log-rethrow boilerplate in Controllers, Handlers, Services, or Repositories | Register `AddSharedFoundationExceptionHandling` + `UseSharedFoundationExceptionHandling()` once and let exceptions propagate |
| Replacing `{ traceId, status, title, errors }` on existing `Shared.Foundation` services | Preserve `GlobalExceptionMiddleware` JSON contract and throw `ValidationException`, `NotFoundException`, `BusinessRuleException`, `ForbiddenException`, `DomainException` |
| Using `MessageBus:Transport = "InMemory"` in Dev, QA, UAT, or Prod | Use `"AzureServiceBus"` (Emulator locally, Managed Identity in Azure); reserve `"InMemory"` for isolated tests only |
| Leaking `NetTopologySuite` types into `Domain` value objects or referencing `Swashbuckle` in `Shared.Foundation` | Use `GeoPoint` / `GeoPolygon` / `BoundingBox` (WGS 84) + opt-in `AddBuildingBlocksSpatial`, and keep OpenAPI / `SharedFoundation.ContractGate` isolated |

---

## 2. `.NET 11` & `C# 15` Modernization Rules Applied to `Shared.Foundation` Patterns

Pair `SharedFoundation` `4.0.1` (`Shared.Foundation`) abstractions with **`.NET 11`** and **`C# 15`** features using the patterns below—preserving 100% compatibility with every `Shared.Foundation` interface and wire contract.

### 2.1 C# 15 `union` Types Paired with `ICommandHandler`, `Result<T>` & Domain Exceptions
Use C# 15 `public union` types inside domain/application workflows to eliminate boolean flag tuples and enforce exhaustive compiler-checked (`CS8509`, no `_` wildcard arm) translation into `Shared.Foundation`'s `Result<T>` or mapped domain exceptions (`NotFoundException`, `BusinessRuleException`, `ValidationException`). When serializing multi-object unions internally, apply `[JsonUnion(TypeClassifier = typeof(JsonUnionTypeStructuralClassifier))]`.

```csharp
// BEFORE (.NET 10 / C# 14): Loosely typed tuple with nullable strings and ad-hoc branching
public async Task<(bool Ok, string? ErrorKind, RateSegmentDto? Dto)> ApplyRateLegacyAsync(
    int segmentId, decimal factor, CancellationToken ct)
{
    var segment = await _unitOfWork.Repository<RateSegment>().GetByIdAsync(segmentId, ct);
    if (segment is null) return (false, "NotFound", null);
    if (segment.IsLocked) return (false, "Locked", null);
    segment.Factor = factor;
    _unitOfWork.Repository<RateSegment>().Update(segment);
    await _unitOfWork.SaveChangesAsync(ct);
    return (true, null, _mapper.Map<RateSegmentDto>(segment));
}

// AFTER (.NET 11 / C# 15 + SharedFoundation 4.0.1): Exhaustive union mapped to Foundation contracts
public sealed record SegmentMissing(int SegmentId);
public sealed record SegmentLocked(int SegmentId, string LockedBy);
public union ApplyRateOutcome(RateSegmentDto, SegmentMissing, SegmentLocked);

public sealed class ApplyRateCommandHandler(IUnitOfWork unitOfWork, IMapper mapper)
    : ICommandHandler<ApplyRateCommand, Result<RateSegmentDto>>
{
    public async Task<Result<RateSegmentDto>> Handle(ApplyRateCommand request, CancellationToken ct)
    {
        ApplyRateOutcome outcome = await ApplyInternalAsync(request, ct);

        // Exhaustive switch (no '_' wildcard) — compiler fails if a new union case is added
        return outcome switch
        {
            RateSegmentDto dto => Result<RateSegmentDto>.Success(dto),
            SegmentMissing missing => throw new NotFoundException($"Segment {missing.SegmentId} was not found."),
            SegmentLocked locked => throw new BusinessRuleException($"Segment {locked.SegmentId} is locked by {locked.LockedBy}.")
        };
    }

    private async Task<ApplyRateOutcome> ApplyInternalAsync(ApplyRateCommand request, CancellationToken ct)
    {
        var repo = unitOfWork.Repository<RateSegment>();
        var segment = await repo.GetByIdAsync(request.SegmentId, ct);
        if (segment is null) return new SegmentMissing(request.SegmentId);
        if (segment.IsLocked) return new SegmentLocked(request.SegmentId, segment.LockedBy ?? "system");

        segment.Factor = request.Factor;
        repo.Update(segment); // Synchronous state mark on IGenericRepository<T>
        await unitOfWork.SaveChangesAsync(ct); // TransactionBehavior commits on return
        return mapper.Map<RateSegmentDto>(segment);
    }
}
```

### 2.2 C# 15 `closed` Hierarchies (`closed class` / `closed record`) & Cross-Service Contract Safety
Apply `closed` + `[JsonPolymorphic(InferClosedTypePolymorphism = true)]` to **service-internal** domain state hierarchies and value-state transitions, while keeping cross-service integration contracts (`IntegrationEvent` records) open/additive across consumers.

```csharp
// BEFORE (.NET 10 / C# 14): Verbose abstract record + manual [JsonDerivedType] maintenance
[JsonPolymorphic]
[JsonDerivedType(typeof(QueuedState), "queued")]
[JsonDerivedType(typeof(ValidatedState), "validated")]
public abstract record LegacySubmissionState { private LegacySubmissionState() { } }
public sealed record QueuedState : LegacySubmissionState;
public sealed record ValidatedState(int RowCount) : LegacySubmissionState;

// AFTER (.NET 11 / C# 15): Closed assembly-scoped state hierarchy with inferred JSON polymorphism
[JsonPolymorphic(InferClosedTypePolymorphism = true)]
public closed record SubmissionLifecycleState;
public sealed record QueuedSubmission : SubmissionLifecycleState;
public sealed record ValidatedSubmission(int ValidRowCount) : SubmissionLifecycleState;
public sealed record RejectedSubmission(IReadOnlyList<string> Reasons) : SubmissionLifecycleState;

public static bool CanPublishNodeChange(SubmissionLifecycleState state) => state switch
{
    QueuedSubmission => false,
    ValidatedSubmission { ValidRowCount: > 0 } => true,
    ValidatedSubmission => false,
    RejectedSubmission => false
};
```

### 2.3 Collection Expression Arguments (`[with(...)]`) in Handlers, Caching & Integration Events
Use C# 15 `[with(capacity: ...)]` and `[with(comparer: ...)]` as the first element in collection expressions when materializing DTOs, Redis batch keys, or `DependencyNodeChangedV1` / integration event metadata.

```csharp
// BEFORE (.NET 10 / C# 14): Explicit List capacity constructor + manual loop + HashSet constructor
var dtos = new List<ClaimRowDto>(rows.Count);
foreach (var row in rows) dtos.Add(MapRow(row));
var uniqueCodes = new HashSet<string>(codes, StringComparer.OrdinalIgnoreCase);

// AFTER (.NET 11 / C# 15 + SharedFoundation 4.0.1): Inline [with(...)] capacity & comparer arguments
List<ClaimRowDto> dtos = [with(capacity: rows.Count), .. rows.Select(MapRow)];
HashSet<string> uniqueCodes = [with(StringComparer.OrdinalIgnoreCase), .. codes];
Dictionary<string, string> scope =
[
    with(capacity: 2, comparer: StringComparer.OrdinalIgnoreCase),
    new("prg_id", command.PrgId.ToString()),
    new("prg_pkg_id", command.PrgPkgId.ToString())
];
```

### 2.4 C# 15 Extension Blocks & Extension Indexers (`extension(...)`) for Okta Claims & Cache Keys
Group strongly typed helper members inside `extension(...)` blocks and expose C# 15 extension indexers where no conflicting instance indexer exists on the receiver.

```csharp
// BEFORE (.NET 10 / C# 14): Scattered FindFirst string literals across services and SignalR hubs
var userId = principal.FindFirst("sub")?.Value;
var scopes = principal.FindFirst("scp")?.Value;

// AFTER (.NET 11 / C# 15): Strongly typed extension indexer on ClaimsPrincipal for Okta claims
public readonly record struct OktaClaimKey(string ClaimType)
{
    public static OktaClaimKey Subject => new("sub");
    public static OktaClaimKey Scope => new("scp");
    public static OktaClaimKey Name => new("name");
}

public static class SharedFoundationPrincipalExtensions
{
    extension(ClaimsPrincipal principal)
    {
        public string? this[OktaClaimKey claim] => principal.FindFirst(claim.ClaimType)?.Value;

        public bool HasOktaScope(string requiredScope) =>
            (principal[OktaClaimKey.Scope]?.Split(' ', StringSplitOptions.RemoveEmptyEntries) ?? [])
            .Contains(requiredScope, StringComparer.Ordinal);
    }
}
```

### 2.5 Labeled `break` and `continue` (`IDE0410`) in Multi-Sheet `IUnitOfWorkFactory` / `BulkInsert` Loops
Use C# 15 labeled `break` and `continue` to coordinate nested row validation inside worksheet or batch loops without mutable boolean flags.

```csharp
// BEFORE (.NET 10 / C# 14): Boolean sentinel flags across nested sheet/row loops
bool abortWorkbook = false;
foreach (var sheet in workbookSheets)
{
    bool skipSheet = false;
    foreach (var row in sheet.Rows)
    {
        if (row.HasFatalSchemaCorruption) { abortWorkbook = true; break; }
        if (row.IsQuarantined) { skipSheet = true; break; }
    }
    if (abortWorkbook) break;
    if (skipSheet) continue;
    await IngestVerifiedSheetAsync(sheet, ct);
}

// AFTER (.NET 11 / C# 15 + IUnitOfWorkFactory): Labeled break/continue with isolated UoW transaction
sheetLoop:
foreach (var sheet in workbookSheets)
{
    foreach (var row in sheet.Rows)
    {
        if (row.HasFatalSchemaCorruption)
        {
            break sheetLoop;
        }
        if (row.IsQuarantined)
        {
            logger.LogWarning("Skipping quarantined sheet {SheetName}", null, sheet.Name);
            continue sheetLoop;
        }
    }

    await using var scope = unitOfWorkFactory.Create();
    await using var tx = await scope.UnitOfWork.BeginTransactionWithAdapterAsync(ct);
    await scope.UnitOfWork.BulkInsert.BulkInsertAsync(
        sheet.Rows,
        new BulkInsertOptions { BatchSize = 10_000, TimeoutSeconds = 120 },
        ct);
    await tx.CommitAsync(ct);
}
```

### 2.6 `.NET 11` `Enumerable.FullJoin` for Bronze/Silver & Segment Reconciliation
Use `Enumerable.FullJoin` instead of multi-pass `GroupJoin` + `DefaultIfEmpty` + anti-join pipelines when reconciling incoming payloads against persisted `IGenericRepository<T>` or `IRawSqlExecutor` snapshots.

```csharp
// BEFORE (.NET 10 / C# 14): Two-pass GroupJoin + HashSet anti-join to detect added, updated, and removed rows
var matchedKeys = bronzeRows.Select(b => b.ClaimKey).ToHashSet(StringComparer.OrdinalIgnoreCase);
var leftPass = bronzeRows.GroupJoin(silverRows, b => b.ClaimKey, s => s.ClaimKey, (b, s) => (Bronze: (ClaimRow?)b, Silver: s.FirstOrDefault()));
var orphans = silverRows.Where(s => !matchedKeys.Contains(s.ClaimKey)).Select(s => (Bronze: (ClaimRow?)null, Silver: (ClaimRow?)s));
var diffs = leftPass.Concat(orphans).ToList();

// AFTER (.NET 11 / C# 15): Single-pass Enumerable.FullJoin with ordinal-ignore-case comparer
var diffs = bronzeRows.FullJoin(
    silverRows,
    bronze => bronze.ClaimKey,
    silver => silver.ClaimKey,
    (bronze, silver) => new SegmentDiffRow(
        Key: bronze?.ClaimKey ?? silver!.ClaimKey,
        BronzeAmount: bronze?.Amount,
        SilverAmount: silver?.Amount),
    StringComparer.OrdinalIgnoreCase).ToList();
```

### 2.7 `.NET 11` Zero-Copy Streams (`ReadOnlyMemoryStream`, `WritableMemoryStream`) & `ZstandardStream`
Wrap `ReadOnlyMemory<byte>` and `Memory<byte>` with `.NET 11` `ReadOnlyMemoryStream` / `WritableMemoryStream` (`System.IO`) when passing in-memory Excel workbooks to `IExcelService.ReadExcelAsync` or compressing large calculation snapshots with `ZstandardStream` (`System.IO.Compression`)—eliminating `.ToArray()` LOH allocations.

```csharp
// BEFORE (.NET 10 / C# 14): Heap byte[] copy via payload.ToArray() just to satisfy Stream API
public async Task<List<Dictionary<string, object>>> ParseWorkbookLegacyAsync(
    IExcelService excelService, ReadOnlyMemory<byte> workbookBytes)
{
    using var stream = new MemoryStream(workbookBytes.ToArray(), writable: false);
    return await excelService.ReadExcelAsync(stream, worksheetIndex: 0, hasHeader: true);
}

// AFTER (.NET 11 / C# 15 + IExcelService + ZstandardStream): Zero-copy memory stream + Zstandard compression
public static async Task<List<Dictionary<string, object>>> ParseWorkbookAsync(
    IExcelService excelService, ReadOnlyMemory<byte> workbookBytes)
{
    await using var stream = new ReadOnlyMemoryStream(workbookBytes);
    return await excelService.ReadExcelAsync(stream, worksheetIndex: 0, hasHeader: true);
}

public static async Task<int> DecompressSnapshotIntoBufferAsync(
    ReadOnlyMemory<byte> compressedZstd, Memory<byte> destination, CancellationToken ct)
{
    await using var source = new ReadOnlyMemoryStream(compressedZstd);
    await using var zstd = new ZstandardStream(source, CompressionMode.Decompress);
    await using var output = new WritableMemoryStream(destination);
    await zstd.CopyToAsync(output, ct);
    return (int)output.Position;
}
```

### 2.8 `.NET 11` `AsyncValidationAttribute`, `IAsyncValidatableObject` & `IAsyncStartupValidator`
Use `.NET 11` `IAsyncStartupValidator` / `IAsyncValidateOptions<TOptions>` (replacing obsolete `IStartupValidator`) to fail fast on invalid `RedisOptions`, `OktaOptions`, or `MessageBusOptions` at startup without `.GetAwaiter().GetResult()`, and pair HTTP-boundary `AsyncValidationAttribute` / `IAsyncValidatableObject` (`builder.Services.AddValidation()`) with MediatR `ValidationBehavior` (`FluentValidation`), reading through `IUnitOfWork` (never `DbContext`).

```csharp
// BEFORE (.NET 10 / C# 14): Sync-over-async blocking inside ValidationAttribute or IStartupFilter
public sealed class LegacyUniqueCodeAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext ctx)
    {
        var uow = ctx.GetRequiredService<IUnitOfWork>();
        bool exists = uow.Repository<ProgramPackage>().AnyAsync(p => p.Code == (string)value!).GetAwaiter().GetResult();
        return exists ? new ValidationResult("Duplicate code.") : ValidationResult.Success;
    }
}

// AFTER (.NET 11 / C# 15 + SharedFoundation 4.0.1): Non-blocking AsyncValidationAttribute + IUnitOfWork
public sealed class UniquePackageCodeAttribute : AsyncValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext) =>
        throw new InvalidOperationException("Invoke asynchronously via IsValidAsync.");

    protected override async Task<ValidationResult?> IsValidAsync(
        object? value, ValidationContext validationContext, CancellationToken cancellationToken)
    {
        if (value is not string code || string.IsNullOrWhiteSpace(code))
        {
            return ValidationResult.Success;
        }

        var uow = validationContext.GetRequiredService<IUnitOfWork>();
        bool exists = await uow.Repository<ProgramPackage>()
            .AnyAsync(p => p.Code == code, cancellationToken);

        return exists
            ? new ValidationResult($"Package code '{code}' already exists.", [validationContext.MemberName ?? "Code"])
            : ValidationResult.Success;
    }
}

public sealed class MessageBusStartupOptionsValidator(IHttpClientFactory httpClientFactory)
    : IAsyncValidateOptions<MessageBusOptions>
{
    public async Task<ValidateOptionsResult> ValidateAsync(string? name, MessageBusOptions options, CancellationToken ct)
    {
        if (!string.Equals(options.Transport, "AzureServiceBus", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(options.Transport, "InMemory", StringComparison.OrdinalIgnoreCase))
        {
            return ValidateOptionsResult.Fail($"Unsupported MessageBus:Transport '{options.Transport}'.");
        }

        await Task.CompletedTask;
        return ValidateOptionsResult.Success;
    }
}
```

---

## 3. Integration & Conflict-Resolution Rules with `AgentGovernance` Skills

Combine this mandatory baseline seamlessly with the specialist skills in `AgentGovernance`:

1. **C# 15 & .NET 11 Core Language Governance** — [dotnet-csharp15-enterprise-governance](../dotnet-csharp15-enterprise-governance/SKILL.md) (plus [migrate-dotnet10-to-dotnet11](../../plugins/dotnet-upgrade/skills/migrate-dotnet10-to-dotnet11/SKILL.md) when upgrading TFMs):
   - Apply all C# 15 language rules (`union`, `closed`, `[with(...)]`, `extension(...)`, labeled `break`/`continue`, `Enumerable.FullJoin`, zero-copy memory streams, `ZstandardStream`, `IAsyncStartupValidator`, `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`).
2. **Advanced Runtime, Zero-Allocation, SIMD & Native AOT** — [dotnet-advanced-runtime-patterns](../dotnet-advanced-runtime-patterns/SKILL.md), [vectorization](../../plugins/dotnet-advanced/skills/vectorization/SKILL.md), [dotnet-pinvoke](../../plugins/dotnet-advanced/skills/dotnet-pinvoke/SKILL.md), [csharp-scripts](../../plugins/dotnet-advanced/skills/csharp-scripts/SKILL.md), [nuget-trusted-publishing](../../plugins/dotnet-advanced/skills/nuget-trusted-publishing/SKILL.md), [dotnet-aot-compat](../../plugins/dotnet-upgrade/skills/dotnet-aot-compat/SKILL.md), and [analyzing-dotnet-performance](../../plugins/dotnet-diag/skills/analyzing-dotnet-performance/SKILL.md):
   - Use `ReadOnlySpan<T>` / `Span<T>`, bounded `stackalloc` (`<= 512` bytes), `ArrayPool<T>.Shared` (`clearArray: true` for sensitive buffers), `TensorPrimitives` / `Vector128<T>`–`Vector512<T>`, and `System.IO.Pipelines` inside hot parsing, actuarial/matrix math, compression, and serialization paths.
   - **Native AOT Scope Rule**: Standard `Shared.Foundation` microservice hosts use EF Core 11, MediatR 15, AutoMapper 17, and Aspose.Cells 23.5.0 (which rely on runtime reflection/dynamic codegen). Apply strict `PublishAot=true` / `[JsonSerializable]` trimming rules to isolated AOT-targeted CLI tools, calculation workers, or sidecars—never break `AddSharedFoundation` reflection scanning in standard hosts.
3. **ASP.NET Core Web API, OpenAPI & SignalR** — [dotnet-aspnetcore-webapi-governance](../dotnet-aspnetcore-webapi-governance/SKILL.md) and [dotnet-webapi](../../plugins/dotnet-aspnetcore/skills/dotnet-webapi/SKILL.md):
   - Apply `CancellationToken` propagation on every endpoint, `TypedResults` / explicit `[ProducesResponseType]` OpenAPI metadata, partitioned rate limiting (`AddRateLimiter`), and SignalR reconnect/presence resilience (`BaseNotificationHub`).
4. **Code Audit, OWASP Top 10, EF Query Tuning & Testing** — [dotnet-security-code-audit](../dotnet-security-code-audit/SKILL.md), [optimizing-ef-core-queries](../../plugins/dotnet-data/skills/optimizing-ef-core-queries/SKILL.md), and [run-tests](../../plugins/dotnet-test/skills/run-tests/SKILL.md):
   - Enforce OWASP Top 10 controls: parameterized `IUnitOfWork.RawSql` + compile-time constant `ORDER BY` allowlists, safe `[JsonPolymorphic(InferClosedTypePolymorphism = true)]` deserialization (zero `BinaryFormatter` or `TypeNameHandling != None`), `CryptographicOperations.FixedTimeEquals`, SSRF host/IP allowlists (`SocketsHttpHandler.ConnectCallback`), Okta scope policies, `<NuGetAudit>true</NuGetAudit>`, and `dotnet list package --vulnerable --include-transitive`.
5. **C# 15 Idioms, Safety/Performance, SOLID Principles & Architecture Patterns** — [csharp-15-modern-idioms](../csharp-15-modern-idioms/SKILL.md), [csharp-15-safety-performance](../csharp-15-safety-performance/SKILL.md), [engineering-principles-guardrails](../engineering-principles-guardrails/SKILL.md), and [design-and-architecture-patterns](../design-and-architecture-patterns/SKILL.md):
   - Apply idiomatic C# 15 syntax (`union` with exhaustive switches, `closed` hierarchies, `[with(...)]`, extension indexers, labeled `break`/`continue`), narrowly scoped `unsafe` blocks, `[LoggerMessage]` / `[JsonSerializable]` / `[GeneratedRegex]`, measurable SOLID/KISS/YAGNI thresholds, evidence-based GoF patterns, Transactional Outbox (`IMessageBus` + EF Core outbox), `IIdempotentCommand`, and `AddStandardResilienceHandler()` while honoring the conflict-resolution overrides below.

### Authoritative Conflict-Resolution Precedence Table (`Shared.Foundation` Wins)

| Area | Generic / Specialist Skill Suggestion | Mandatory `Shared.Foundation` Override |
|---|---|---|
| **Repository Surface** | Create custom `IOrderRepository` / `IOrderReadRepository` interfaces for every entity and ban `GetQueryable()` in handlers | Use `_unitOfWork.Repository<T>()` (`IGenericRepository<T>`) with `.GetQueryable().AsNoTracking()` + DTO projection (`Select` / `IMapper`), `_unitOfWork.RawSql`, or `_unitOfWork.BulkInsert`; introduce custom interfaces only for non-EF external ports |
| **HTTP Error Envelope** | Replace error handling with standalone `AddProblemDetails()` + `IExceptionHandler` | On `Shared.Foundation` services, register `AddSharedFoundationExceptionHandling` + `UseSharedFoundationExceptionHandling()` to preserve the `{ traceId, status, title, errors }` contract across frontend and API consumers |
| **OpenAPI Generation** | Never use `Swashbuckle.AspNetCore` in `.NET 11` projects | Standard `.NET 11` consumers use `Microsoft.AspNetCore.OpenApi` (`11.0.0`, OpenAPI `3.2.0`); services explicitly adopting companion `SharedFoundation.ContractGate` use `Swashbuckle.AspNetCore.SwaggerGen` (`11.0.1`) + `Microsoft.OpenApi` (`3.11.1`) gated to Development |
| **CQRS & Mapping DI** | Manual handler wiring or Mapperly replacement | Keep unified `AddSharedFoundation(configuration, applicationAssemblies)` with licensed `MediatR` `15.0.0` + `AutoMapper` `17.0.0` (`BaseAutoMapperProfile`) unless a service explicitly designs a non-AutoMapper hot-path projector |
| **ISP / YAGNI on Persistence Ports** | Split interfaces with `> 5–7` methods (`IGenericRepository<T>`) or create narrow single-method repository wrappers per handler | Preserve `Shared.Foundation` canonical `IGenericRepository<T>` and `IUnitOfWork` contracts intact; apply ISP (`<= 5–7` methods) and YAGNI only to custom service/domain interfaces |
| **Cross-Cutting Pipeline Decorators** | Write custom GoF Decorator classes around MediatR handlers for logging, caching, validation, idempotency, or transactions | Use the built-in `AddSharedFoundation` 5-stage MediatR pipeline (`LoggingBehavior`, `CachingBehavior`, `ValidationBehavior`, `IdempotencyBehavior`, `TransactionBehavior`); reserve custom decorators for non-MediatR outbound ports |
| **Outbox & Idempotency Plumbing** | Hand-roll custom SQL outbox tables/polling workers or custom idempotency middleware | Use `IMessageBus` (`AddMessageBus` + MassTransit `8.5.12` EF Core Outbox within `IUnitOfWork`) for atomic event publishing and `IIdempotentCommand` + `IdempotencyBehavior<,>` (`IIdempotencyStore`) for command deduplication |
| **Outcome `union` Naming** | Declare `public union Result<T>(...)` in application/domain namespaces | Avoid colliding with `Shared.Foundation.Common.Results.Result<T>`; name domain unions specifically (e.g., `LookupResult<T>`, `ApplyRateOutcome`) and map exhaustively to `Shared.Foundation` `Result<T>` or domain exceptions |

---

## 4. Pre-Work & Code Review Verification Checklist

Validate every item below before writing, refactoring, or approving `.NET` project code:

- [ ] **1. SDK & TFM Readiness**: Verified `.csproj` / `Directory.Build.props` / `global.json` target (`net11.0` + `LangVersion` `15.0` for `SharedFoundation` `4.0.1`; if `.NET 11` SDK is missing when CLI is approved, offered [Setup-DotNetEnvironment.ps1](../../tools/Setup-DotNetEnvironment.ps1)).
- [ ] **2. Clean Architecture Layering**: Confirmed `Domain` has zero infrastructure dependencies (including zero `NetTopologySuite` leaks on `GeoPoint`/`GeoPolygon`/`BoundingBox`) and `Application` never references `Infrastructure` or concrete `DbContext` types.
- [ ] **3. Zero Direct `DbContext` Leakage**: Confirmed **no** Controller, Minimal API endpoint, SignalR Hub, Middleware, or `Application` Handler/Service injects `DbContext`, `YourDbContext`, or `DbSet<T>`.
- [ ] **4. Proper `IUnitOfWork` & `IGenericRepository<T>` Usage**: Used `_unitOfWork.Repository<T>()` (with synchronous `Update`/`Remove`), `IUnitOfWorkFactory.Create()` for parallel work, `_unitOfWork.BulkInsert` for bulk inserts, or `AddNoOpUnitOfWork()` for DB-free services; zero `SaveChangesAsync()` calls inside repository helpers.
- [ ] **5. Transaction Ownership Discipline**: Verified commands rely on `TransactionBehavior` (or `ISkipTransaction` when external-only) without nested manual commits, and manual transactions use `await using var tx = await _unitOfWork.BeginTransactionWithAdapterAsync(ct)` or `ExecuteInTransactionAsync`.
- [ ] **6. Parameterized Raw SQL**: Confirmed all SQL runs through `_unitOfWork.RawSql` / `IQueryProvider` with bound parameters (`@param`) and compile-time `ORDER BY` allowlists—zero string concatenation or interpolation.
- [ ] **7. Unified DI & License Hygiene**: Confirmed a single `AddSharedFoundation(...)` (or `AddSharedFoundationWithPersistence<TContext>(...)`) call with zero duplicate `AddMediatR`/`AddAutoMapper` calls, `Aspose.Cells` kept at `23.5.0`, and zero hardcoded/logged `LUCKYPENNY_LICENSE_KEY` or connection-string secrets.
- [ ] **8. Exception Boundary Purity**: Confirmed `AddSharedFoundationExceptionHandling(configuration)` + early `UseSharedFoundationExceptionHandling()` are wired, domain failures throw `Shared.Foundation` exception types (`ValidationException`, `NotFoundException`, `BusinessRuleException`, `ForbiddenException`, `DomainException`), and zero catch/log/rethrow wrappers exist.
- [ ] **9. Messaging, Spatial, Auth, CORS & OpenAPI Isolation**: Verified `MessageBus:Transport` uses `AzureServiceBus` (MassTransit `8.5.12`) outside isolated tests, cross-service contracts remain additive-only in service-owned assemblies, spatial features opt in via `AddBuildingBlocksSpatial`, Okta/JWT + `AddDynamicCors` (`AllowCredentials = true` for SignalR) are enforced, and any `SharedFoundation.ContractGate` usage is gated behind `EnableContractGate` / `#if TAPS_CONTRACT_GATE` + `ContractGateEnvironmentGuard`.
- [ ] **10. `.NET 11`, `C# 15` & Security Audit**: Applied C# 15 patterns (`union`, `closed`, `[with(...)]`, `extension(...)`, labeled `break`/`continue`, `FullJoin`, `ReadOnlyMemoryStream`/`WritableMemoryStream`, `ZstandardStream`, `IAsyncStartupValidator`) where beneficial and verified `dotnet list package --vulnerable --include-transitive` reports zero unpatched CVEs (when CLI execution is approved).
