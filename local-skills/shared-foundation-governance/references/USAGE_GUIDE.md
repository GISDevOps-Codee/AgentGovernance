# Shared.Foundation - Usage Guide

## Table of Contents
1. [Installation](#installation)
2. [Configuration](#configuration)
3. [Service Registration](#service-registration)
4. [Logging & Global Exception Handling](#logging--global-exception-handling)
5. [Using Repository Pattern & Unit of Work](#using-repository-pattern--unit-of-work)
6. [Using Raw SQL Execution](#using-raw-sql-execution)
7. [Using Redis Caching](#using-redis-caching)
8. [Using Identity & Authentication](#using-identity--authentication)
9. [Using JWT Authentication](#using-jwt-authentication)
10. [Using SignalR Real-Time Communication](#using-signalr-real-time-communication)
11. [Using Okta Authentication & Authorization](#using-okta-authentication--authorization)
12. [Using CORS Configuration](#using-cors-configuration)
13. [Using MediatR & CQRS Pattern](#using-mediatr--cqrs-pattern)
14. [Using the Message Bus (MassTransit)](#using-the-message-bus-masstransit)
15. [Using Dependency Graph Contracts](#using-dependency-graph-contracts)
16. [Using Script Execution Abstractions](#using-script-execution-abstractions)
17. [Using AutoMapper](#using-automapper)
18. [Using Excel Services](#using-excel-services)
19. [Complete Integration Examples](#complete-integration-examples)
20. [Version History](#version-history)

---

## Installation

### Upgrading from 2.x to 3.0.0

1. Retarget the service and its tests to `net11.0`. Install the .NET 11 SDK on build agents and update deployed ASP.NET Core runtimes or container images before rollout. Services staying on .NET 10 must stay on 2.x.
2. Update direct references that overlap with Foundation, especially EF Core 11, MediatR 15, AutoMapper 17 and MassTransit 8.5.12 (Apache-2.0 open source; MassTransit 9.x requires a commercial Massient license). Verify vendor license entitlements. For SQL connection strings using Microsoft Entra authentication, review the separate `Microsoft.Data.SqlClient.Extensions.Azure` provider required by SqlClient 7.
3. Keep the existing `AddSharedFoundation` registration. Run service integration tests for SQL, messaging, cache serialization and authentication. Applications using ContractGate should update both packages to 3.0.2 and compare exported OpenAPI documents.
4. Keep Aspose.Cells at 23.5.0 when migrating to Foundation 3.x. Before deployment, initialize it with `requireLicense: true` and reopen an exported workbook to verify it contains no evaluation worksheet. Repeat this check if the service overrides the Aspose version.

### 1. Install the NuGet Package

```bash
dotnet add package Shared.Foundation --version 3.0.2
```

Or via Package Manager Console:
```powershell
Install-Package Shared.Foundation -Version 3.0.2
```

Or add to your `.csproj` file:
```xml
<ItemGroup>
    <PackageReference Include="Shared.Foundation" Version="3.0.2" />
</ItemGroup>
```

---

## Configuration

### appsettings.json

Add the following configuration sections to your `appsettings.json`:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=.;Database=YourDatabase;Trusted_Connection=true;TrustServerCertificate=true;",
        "IdentityConnection": "Server=.;Database=YourIdentityDb;Trusted_Connection=true;TrustServerCertificate=true;",
        "AzureSignalR": "Endpoint=https://your-signalr.service.signalr.net;AccessKey=your-key;Version=1.0;",
        "Redis": "localhost:6379"
  },
  
  "RedisOptions": {
    "ConnectionString": "localhost:6379,password=yourpassword,ssl=false,abortConnect=false",
    "Database": 0,
    "ProjectName": "YourProjectName",
    "Environment": "Development",
    "DefaultExpirationMinutes": 60,
    "KeyDelimiter": ":",
    "EnableConnectionPooling": true,
    "ConnectTimeout": 5000,
    "SyncTimeout": 5000,
    "AbortOnConnectFail": false,
    "ConnectRetry": 3,
    "UseSsl": false,
    "AllowAdmin": false
  },
  
  "JwtOptions": {
    "SecretKey": "your-super-secret-key-minimum-32-characters-long",
    "Issuer": "YourApplication",
    "Audience": "YourApplicationUsers",
    "ExpirationMinutes": 60,
    "ValidateIssuer": true,
    "ValidateAudience": true,
    "ValidateLifetime": true,
    "ValidateIssuerSigningKey": true
  },
  
  "Okta": {
    "Issuer": "https://your-domain.okta.com/oauth2/default",
    "Audience": "api://default",
    "ClaimTypes": {
      "Scope": "scp",
      "Name": "name",
      "Role": "groups"
    },
    "Scopes": {
      "read": "Read access to resources",
      "write": "Write access to resources",
      "admin": "Administrative access"
    },
    "RequireHttpsMetadata": true,
    "ClockSkewMinutes": 5
  },
  
  "CorsSettings": {
    "AllowedOrigins": [
      "http://localhost:3000",
      "https://yourdomain.com"
    ],
    "AllowCredentials": true,
    "AllowedMethods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    "AllowedHeaders": ["*"],
    "ExposedHeaders": ["Content-Disposition"],
    "PreflightMaxAgeSeconds": 3600
  },
  
  "SignalR": {
        "Provider": "Azure",
        "AzureSignalR": {
            "ConnectionString": "Endpoint=https://your-signalr.service.signalr.net;AccessKey=your-key;Version=1.0;"
        }
  }
}
```

### Environment Variables (Optional - for Docker/Kubernetes)

```bash
# Database
ConnectionStrings__DefaultConnection="Server=sql-server;Database=YourDb;User=sa;Password=xxx;"

# Redis
RedisOptions__ConnectionString="redis-cluster:6379"
RedisOptions__ProjectName="YourProject"
RedisOptions__Environment="Production"
RedisOptions__Database="0"

# SignalR
SignalR__Provider="Azure"
ConnectionStrings__AzureSignalR="Endpoint=https://your-signalr.service.signalr.net;AccessKey=your-key;Version=1.0;"
ConnectionStrings__Redis="redis-cluster:6379"

# JWT
JwtOptions__SecretKey="your-secret-key"
JwtOptions__Issuer="YourApp"
JwtOptions__Audience="YourAppUsers"

# Lucky Penny bundle license for MediatR and AutoMapper
LUCKYPENNY_LICENSE_KEY="your-luckypenny-bundle-license-key"
```

---

## Service Registration

### Version 2.0 Migration and Bundle Licensing

Call `AddSharedFoundation` once per service with `IConfiguration` and the actual
application assemblies containing handlers and profiles. The standalone MediatR
and AutoMapper registration helpers were removed in 2.0.0. Do not combine the
shared entry point with separate vendor registrations. Aspose Excel registration
is already included; persistence, authentication and cache backends remain optional.

Shared.Foundation resolves the Lucky Penny bundle key once and applies the same
value to MediatR and AutoMapper. The preferred runtime input is the
`LUCKYPENNY_LICENSE_KEY` environment variable provided by DevOps. Version 2.0.1 and later
also accepts `LuckyPennyLicense:LicenseKey` and `LuckyPennyLicense:SecretKey`
configuration values so services remain compatible with section-based DevOps
configuration. Missing, empty and whitespace-only values are treated as
unconfigured and do not fail startup. The literal placeholder
`LUCKYPENNY_LICENSE_KEY` is ignored. No service should read or pass the raw key.
Foundation 3.0.2 uses MediatR 15.0.0 and AutoMapper 17.0.0.

Production flow: Azure Key Vault or release variable -> Helm values ->
`LUCKYPENNY_LICENSE_KEY` environment variable -> `IConfiguration` ->
Shared.Foundation -> MediatR and AutoMapper.

Each consuming Helm chart supplies the runtime environment variable from the
`luckyPennyLicense` values section:

```yaml
luckyPennyLicense:
    licenseKey: ""
    secretKey: LUCKYPENNY_LICENSE_KEY
```

DevOps owns provisioning, access control, rotation and bundle entitlement
verification. Never put the real value in application settings, tests, logs or
source control. Restart workloads after rotation because environment variables
are captured when containers start.

Shared.Foundation suppresses `LuckyPennySoftware.MediatR.License` and
`LuckyPennySoftware.AutoMapper.License` logs because vendor diagnostics can disclose
decoded license metadata. This also suppresses vendor license warnings/errors;
log silence and synthetic-key tests do not prove production entitlement.

For persistence, use
`AddSharedFoundationWithPersistence<YourDbContext>(configuration, applicationAssemblies, connectionStringName)`
instead of additionally calling `AddSharedFoundation`.

### Program.cs - Basic Setup

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Register all Shared Foundation services
builder.Services.AddSharedFoundation(builder.Configuration, typeof(ApplicationAssemblyMarker).Assembly);

var app = builder.Build();
app.Run();
```

### Program.cs - Complete Setup with All Features

```csharp
using Shared.Foundation.Extensions;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// 1. Register DbContext and Persistence (Repository + Unit of Work)
builder.Services.AddPersistence<YourDbContext>(
    builder.Configuration,
    "DefaultConnection");

// 2. Register Redis Caching
builder.Services.AddRedisCache(
    builder.Configuration.GetSection("RedisOptions"));

// 3. Register Identity (Optional)
builder.Services.AddIdentitySupport<ApplicationUser, YourIdentityDbContext>(
    builder.Configuration);

// 4. Register JWT Authentication
builder.Services.AddJwtAuthentication(
    builder.Configuration.GetSection("JwtOptions"));

// 5. Register shared CQRS, mapping and Excel infrastructure
builder.Services.AddSharedFoundation(builder.Configuration, typeof(ApplicationAssemblyMarker).Assembly);

// Add controllers/minimal APIs
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

// Configure middleware
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
```

## Logging & Global Exception Handling

Add the shared logging abstraction and global exception middleware to every API with a few lines:

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// AddSharedFoundationExceptionHandling also registers the shared scoped logging abstraction.
// Pass configuration to bind GlobalExceptionHandlingOptions from "ApiSettings" (reads ApiSettings:DetailedErrors).
builder.Services.AddSharedFoundationExceptionHandling(builder.Configuration);

// register the rest of your services here

var app = builder.Build();

// place early in the pipeline (before authentication/authorization)
app.UseSharedFoundationExceptionHandling();

// the rest of your middleware
app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.Run();
```

**Behavior:**
- Standardized error payload: `{ "traceId": "...", "status": 400, "title": "Validation Failed", "errors": ["..."] }`
- Exception mapping: ValidationException → 400, NotFoundException/KeyNotFoundException → 404, BusinessRuleException → 409, DomainException → 422, ForbiddenException → 403, UnauthorizedAccessException → 401. Database concurrency/constraint conflicts → 409, SQL/general timeouts → 504, transient SQL failures → 503, cancellation → 499, otherwise → 500.
- TraceId is automatically populated from `HttpContext.TraceIdentifier` and added to both logs and responses
- Mapped domain exceptions always return their real message; only unexpected (500) exceptions are gated
- Detailed messages for unexpected exceptions are controlled by `GlobalExceptionHandlingOptions.DetailedErrors` (bound from `ApiSettings:DetailedErrors`) or the `Development` environment; stack traces are never leaked
- The middleware resolves the scoped `IApplicationLogger<GlobalExceptionMiddleware>` per request, so no consumer-side lifetime override is required

**Controlling detailed errors:**

Enable real messages for unexpected exceptions per environment via configuration:

```jsonc
// appsettings.dev.json / appsettings.uat.json
"ApiSettings": {
  "DetailedErrors": true
}

// appsettings.prod.json
"ApiSettings": {
  "DetailedErrors": false
}
```

Or configure it in code:

```csharp
builder.Services.AddSharedFoundationExceptionHandling(options =>
{
    options.DetailedErrors = builder.Environment.IsDevelopment();
});
```

> The unhandled exception is always logged in full (with stack trace) regardless of `DetailedErrors`; the flag only affects what is returned to the client.

**Trace context (`SharedFoundation.ContractGate` development extension):** `UseSharedFoundationTraceContext()` (provided by the companion `SharedFoundation.ContractGate` package) gives every request one trace ID that the browser, the error payload, and the service log share.
Call it before `UseSharedFoundationExceptionHandling()`.
It takes the trace ID from a valid W3C `traceparent` request header (otherwise ASP.NET Core's `HttpContext.TraceIdentifier`), returns it in the `X-Trace-Id` response header, adds a `TraceId` scope to every log written during the request, and ends each request with one line:

```text
HTTP GET /api/items/1 responded 404 in 12 ms trace_id=8f959a14d5a523c3d038312ddb1b7a9b
```

5xx responses are logged at Error level, others at Information.
Browsers can read the header only when CORS exposes it:

```csharp
policy.WithExposedHeaders(TraceContextMiddleware.TraceIdHeader);
```

**Logging abstraction:** `IApplicationLogger<T>` wraps `ILogger<T>` with structured scopes and correlation enrichment. It is used by MediatR LoggingBehavior, ValidationBehavior, and TransactionBehavior for consistent request lifecycle logs.

### Exception and transaction ownership

- Register the shared HTTP boundary once. Do not add catch/log/rethrow wrappers to
  controllers, handlers, services, or repositories. Unexpected exceptions retain their
  identity and stack trace as they propagate to `GlobalExceptionMiddleware`.
- `LoggingBehavior` records elapsed time and `Succeeded` in `finally`; it does not duplicate
  exception logs. `TransactionBehavior` reports commit only after the owning helper succeeds.
- Keep local catches for actual recovery, resource cleanup, or meaningful exception
  translation. Existing endpoint-specific transport contracts can retain targeted mappings.
  Expected Redis/cache-read and invalid-token recovery remains local; unexpected failures
  propagate. Startup, background work, and message consumers use their host/transport boundary,
  not HTTP middleware.
- The middleware clears an unstarted partial response before writing its existing JSON error
  payload. If the response has started, it logs and rethrows rather than corrupting the stream.
- Global handling does not manage transactions. Prefer `ExecuteInTransactionAsync` for an
  operation that owns a complete transaction and requires the provider execution strategy.
  It reuses `ExecuteInRetryableTransactionAsync`, commits on success, rolls back with
  `CancellationToken.None` on failure, and always disposes the transaction.
- Secondary rollback/disposal failures are attached to the original exception under
  `Shared.Foundation.*Failure` in `Exception.Data`. The global handler includes these details
  from the exception and its inner exceptions in structured logs, never the response body.
  Explicit rollback errors are not silently suppressed based on SQL codes or message text.
- A transaction returned by `BeginTransactionWithAdapterAsync` belongs exclusively to that
  adapter: use its `CommitAsync`/`RollbackAsync` and dispose it. Do not complete it through
  the Unit of Work. An uncommitted relational transaction rolls back on disposal.
- Never manually commit or roll back inside an automatic transaction callback. An enclosing
  `TransactionBehavior` already owns the command transaction; avoid starting another one
  unless the command intentionally opts out through `ISkipTransaction`.

Consumers using NuGet must upgrade to a newly published Shared.Foundation release to receive
these implementation changes. Updating the source checkout alone does not replace an installed
package. Live SQL Server validation remains a separate check against a disposable test database;
the shared regression suite exercises relational ownership and failure paths in isolation.

### Creating Your DbContext

```csharp
using Shared.Foundation.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

public class YourDbContext : BaseDbContext
{
    public YourDbContext(DbContextOptions<YourDbContext> options) 
        : base(options)
    {
    }

    // Your entities
    public DbSet<Product> Products { get; set; }
    public DbSet<Order> Orders { get; set; }
    public DbSet<Customer> Customers { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Your entity configurations
        modelBuilder.Entity<Product>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(200);
        });
    }
}
```



### Creating Your Entities


```csharp
using Shared.Foundation.Domain.Entities;

// Simple entity
public class Product : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public int Stock { get; set; }
}

// Entity with audit fields
public class Order : AuditableEntity
{
    public DateTime OrderDate { get; set; }
    public int CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
}

public class Customer : AuditableEntity
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public ICollection<Order> Orders { get; set; } = new List<Order>();
}
```

---

## Using Repository Pattern & Unit of Work

### Basic CRUD Operations

```csharp
using Shared.Foundation.Application.Interfaces.UnitOfWork;

public class ProductService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<ProductService> _logger;

    public ProductService(IUnitOfWork unitOfWork, ILogger<ProductService> logger)
    {
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    // Get by ID
    public async Task<Product?> GetProductByIdAsync(int id)
    {
        return await _unitOfWork.Repository<Product>()
            .GetByIdAsync(id);
    }

    // Get all
    public async Task<IEnumerable<Product>> GetAllProductsAsync()
    {
        return await _unitOfWork.Repository<Product>()
            .GetAllAsync();
    }

    // Find with criteria
    public async Task<IEnumerable<Product>> GetProductsInStockAsync()
    {
        return await _unitOfWork.Repository<Product>()
            .FindAsync(p => p.Stock > 0);
    }

    // Create
    public async Task<Product> CreateProductAsync(Product product)
    {
        await _unitOfWork.Repository<Product>()
            .AddAsync(product);
        await _unitOfWork.SaveChangesAsync();
        
        return product;
    }

    // Update
    public async Task UpdateProductAsync(Product product)
    {
        _unitOfWork.Repository<Product>().Update(product);
        await _unitOfWork.SaveChangesAsync();
    }

    // Delete
    public async Task DeleteProductAsync(int id)
    {
        var product = await _unitOfWork.Repository<Product>()
            .GetByIdAsync(id);
        
        if (product != null)
        {
            _unitOfWork.Repository<Product>().Remove(product);
            await _unitOfWork.SaveChangesAsync();
        }
    }

    // Complex query with IQueryable
    public async Task<List<Product>> GetExpensiveProductsAsync(decimal minPrice)
    {
        return await _unitOfWork.Repository<Product>()
            .GetQueryable()
            .Where(p => p.Price >= minPrice)
            .OrderByDescending(p => p.Price)
            .Take(10)
            .ToListAsync();
    }
}
```

### Isolated Unit of Work per Sheet (Factory)

Use `IUnitOfWorkFactory` to create a new `IUnitOfWork` in an isolated DI scope for each sheet. This ensures independent DbContext instances and transaction boundaries so sheets can run in parallel without shared locks.

```csharp
using Shared.Foundation.Application.Interfaces.Logging;
using Shared.Foundation.Application.Interfaces.UnitOfWork;

public class SheetIngestionService
{
    private readonly IUnitOfWorkFactory _unitOfWorkFactory;
    private readonly IApplicationLogger<SheetIngestionService> _logger;

    public SheetIngestionService(
        IUnitOfWorkFactory unitOfWorkFactory,
        IApplicationLogger<SheetIngestionService> logger)
    {
        _unitOfWorkFactory = unitOfWorkFactory;
        _logger = logger;
    }

    public async Task IngestSheetsAsync(IEnumerable<SheetPayload> sheets, CancellationToken ct)
    {
        var tasks = sheets.Select(sheet => IngestSheetAsync(sheet, ct));
        await Task.WhenAll(tasks);
    }

    private async Task IngestSheetAsync(SheetPayload sheet, CancellationToken ct)
    {
        await using var scope = _unitOfWorkFactory.Create();
        var uow = scope.UnitOfWork;

        await using var tx = await uow.BeginTransactionWithAdapterAsync(ct);

        try
        {
            // Example write operations - repositories and/or RawSql
            await uow.Repository<SheetRow>().AddRangeAsync(sheet.Rows, ct);
            await uow.SaveChangesAsync(ct);

            await tx.CommitAsync(ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Sheet ingestion failed for {SheetName}", sheet.Name);
            await tx.RollbackAsync(ct);
            throw;
        }
    }
}
```

### High-Performance Bulk Insert (Insert-Only)

Use the built-in bulk inserter for large imports/ingestions. It bypasses change tracking, batches rows, participates in the current transaction, and never exposes DbContext.

```csharp
using Shared.Foundation.Application.Interfaces.Persistence;
using Shared.Foundation.Application.Interfaces.UnitOfWork;

public class ProductImportService
{
    private readonly IUnitOfWork _unitOfWork;

    public ProductImportService(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task ImportAsync(IEnumerable<Product> products, CancellationToken ct)
    {
        await using var tx = await _unitOfWork.BeginTransactionWithAdapterAsync(ct);

        await _unitOfWork.BulkInsert.BulkInsertAsync(
            products,
            new BulkInsertOptions
            {
                BatchSize = 10000,
                TimeoutSeconds = 120
            },
            ct);

        // Call SaveChangesAsync only if you also performed tracked repository work in this unit of work
        await tx.CommitAsync(ct);
    }
}
```

**Usage guidance**
- Insert-only: no updates/upserts/deletes. Defaults skip identity columns; set `KeepIdentity = true` when you must preserve provided keys.
- Respects audit defaults: `CreatedAt` is auto-populated for `IAuditableEntity` when missing.
- Transaction-safe: use `BeginTransactionWithAdapterAsync` to combine with other work; raw SQL can still join the same transaction if needed.
- Provider-aware: uses SqlBulkCopy for SQL Server; gracefully falls back to `AddRangeAsync` for other providers while keeping the same API.

### Using an Owned Transaction with the Execution Strategy

```csharp
public class OrderService
{
    private readonly IUnitOfWork _unitOfWork;

    public async Task CreateOrderWithItemsAsync(Order order, List<OrderItem> items)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async cancellationToken =>
        {
            // Add order
            await _unitOfWork.Repository<Order>().AddAsync(order);
            await _unitOfWork.SaveChangesAsync();

            // Add order items
            foreach (var item in items)
            {
                item.OrderId = order.Id;
                await _unitOfWork.Repository<OrderItem>().AddAsync(item);
            }
            await _unitOfWork.SaveChangesAsync();

            // Update product stock
            foreach (var item in items)
            {
                var product = await _unitOfWork.Repository<Product>()
                    .GetByIdAsync(item.ProductId);
                
                if (product != null)
                {
                    product.Stock -= item.Quantity;
                    _unitOfWork.Repository<Product>().Update(product);
                }
            }
            await _unitOfWork.SaveChangesAsync();

            return true;
        });
    }
}
```

### Using Transaction Adapter (Recommended)

The **UnitOfWorkTransactionAdapter** provides a safer and cleaner way to handle transactions with automatic rollback on disposal if not explicitly committed.

#### Key Features

1. **Automatic Rollback**: If an exception occurs or you forget to commit, the transaction automatically rolls back when disposed
2. **State Tracking**: Provides `IsCommitted`, `IsRolledBack`, and `IsActive` properties to check transaction state
3. **Safety Guards**: Prevents double-commit, commit-after-rollback, and other invalid operations
4. **Async Support**: Full support for both sync and async disposal patterns
5. **Cleaner Code**: No need for try-catch-finally blocks in most cases

#### Basic Usage Pattern

```csharp
public class OrderService
{
    private readonly IUnitOfWork _unitOfWork;

    // Pattern 1: Simple automatic rollback
    public async Task CreateOrderAsync(Order order)
    {
        // Use 'await using' for automatic disposal
        await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync();

        // Perform all operations
        await _unitOfWork.Repository<Order>().AddAsync(order);
        await _unitOfWork.SaveChangesAsync();

        // Commit at the end - if this line is not reached, transaction auto-rolls back
        await transaction.CommitAsync();
    }
    
    // Pattern 2: With cancellation token support
    public async Task CreateOrderWithCancellationAsync(Order order, CancellationToken cancellationToken)
    {
        await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync(cancellationToken);

        await _unitOfWork.Repository<Order>().AddAsync(order);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);
    }
}
```

#### Advanced Usage Patterns

##### Pattern 1: Conditional Commit Based on Business Logic

```csharp
public async Task<(bool Success, string Message)> ProcessPaymentAsync(int orderId, decimal amount)
{
    await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync();

    var order = await _unitOfWork.Repository<Order>().GetByIdAsync(orderId);
    if (order == null)
    {
        // Explicit rollback (though automatic on disposal)
        await transaction.RollbackAsync();
        return (false, "Order not found");
    }

    // Validate business rules
    if (order.TotalAmount != amount)
    {
        await transaction.RollbackAsync();
        return (false, "Amount mismatch");
    }

    if (order.Status == "Paid")
    {
        await transaction.RollbackAsync();
        return (false, "Order already paid");
    }

    // Process payment
    order.Status = "Paid";
    order.PaidAt = DateTime.UtcNow;
    _unitOfWork.Repository<Order>().Update(order);
    await _unitOfWork.SaveChangesAsync();

    // Update inventory
    var inventory = await _unitOfWork.Repository<Inventory>()
        .FirstOrDefaultAsync(i => i.ProductId == order.ProductId);
    
    if (inventory != null && inventory.Stock < order.Quantity)
    {
        await transaction.RollbackAsync();
        return (false, "Insufficient stock");
    }

    if (inventory != null)
    {
        inventory.Stock -= order.Quantity;
        _unitOfWork.Repository<Inventory>().Update(inventory);
        await _unitOfWork.SaveChangesAsync();
    }

    // Commit if all validations pass
    await transaction.CommitAsync();
    return (true, "Payment processed successfully");
}
```

##### Pattern 2: Multi-Step Operations with State Checking

```csharp
public async Task<bool> ComplexWorkflowAsync(WorkflowData data)
{
    await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync();

    // Step 1: Create master record
    var master = new MasterRecord { Name = data.Name };
    await _unitOfWork.Repository<MasterRecord>().AddAsync(master);
    await _unitOfWork.SaveChangesAsync();

    // Check transaction is still active before proceeding
    if (!transaction.IsActive)
        return false;

    // Step 2: Create detail records
    foreach (var detail in data.Details)
    {
        detail.MasterId = master.Id;
        await _unitOfWork.Repository<DetailRecord>().AddAsync(detail);
    }
    await _unitOfWork.SaveChangesAsync();

    // Step 3: Update related entities
    var relatedEntities = await _unitOfWork.Repository<RelatedEntity>()
        .FindAsync(e => e.Category == data.Category);
    
    foreach (var entity in relatedEntities)
    {
        entity.LastModified = DateTime.UtcNow;
        _unitOfWork.Repository<RelatedEntity>().Update(entity);
    }
    await _unitOfWork.SaveChangesAsync();

    // Final check before commit
    if (transaction.IsActive && !transaction.IsCommitted && !transaction.IsRolledBack)
    {
        await transaction.CommitAsync();
        return true;
    }

    return false;
}
```

##### Pattern 3: Nested Business Logic with Early Exit

```csharp
public async Task<OrderResult> CreateOrderWithItemsAsync(Order order, List<OrderItem> items)
{
    await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync();

    // Validate order data
    if (!ValidateOrder(order))
        return OrderResult.Invalid("Invalid order data");

    // Create order
    await _unitOfWork.Repository<Order>().AddAsync(order);
    await _unitOfWork.SaveChangesAsync();

    // Process each item
    foreach (var item in items)
    {
        // Validate item
        var product = await _unitOfWork.Repository<Product>().GetByIdAsync(item.ProductId);
        if (product == null)
        {
            // Automatic rollback on disposal
            return OrderResult.Failed($"Product {item.ProductId} not found");
        }

        if (product.Stock < item.Quantity)
        {
            return OrderResult.Failed($"Insufficient stock for product {product.Name}");
        }

        // Add order item
        item.OrderId = order.Id;
        await _unitOfWork.Repository<OrderItem>().AddAsync(item);

        // Update product stock
        product.Stock -= item.Quantity;
        _unitOfWork.Repository<Product>().Update(product);
    }

    await _unitOfWork.SaveChangesAsync();

    // Create invoice
    var invoice = new Invoice
    {
        OrderId = order.Id,
        TotalAmount = items.Sum(i => i.Quantity * i.Price),
        CreatedAt = DateTime.UtcNow
    };
    await _unitOfWork.Repository<Invoice>().AddAsync(invoice);
    await _unitOfWork.SaveChangesAsync();

    // Everything succeeded - commit
    await transaction.CommitAsync();
    return OrderResult.Success(order.Id);
}
```

##### Pattern 4: Retry Logic with Transaction Adapter

```csharp
public async Task<bool> ProcessWithRetryAsync(ProcessData data, int maxRetries = 3)
{
    for (int attempt = 0; attempt < maxRetries; attempt++)
    {
        await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync();

        try
        {
            // Perform operations
            await ProcessDataAsync(data);
            await _unitOfWork.SaveChangesAsync();

            // Commit
            await transaction.CommitAsync();
            return true; // Success
        }
        catch (DbUpdateConcurrencyException)
        {
            // Transaction automatically rolled back
            if (attempt == maxRetries - 1)
                throw; // Last attempt failed

            // Exponential backoff
            await Task.Delay(TimeSpan.FromSeconds(Math.Pow(2, attempt)));
        }
        catch (Exception)
        {
            // Transaction automatically rolled back
            throw; // Don't retry on non-concurrency exceptions
        }
    }

    return false;
}
```

##### Pattern 5: Transaction with Timeout

```csharp
public async Task ProcessWithTimeoutAsync(ProcessData data, int timeoutSeconds = 30)
{
    using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(timeoutSeconds));

    try
    {
        await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync(cts.Token);

        // Long-running operations
        await PerformLongRunningOperationsAsync(data, cts.Token);
        await _unitOfWork.SaveChangesAsync(cts.Token);

        await transaction.CommitAsync(cts.Token);
    }
    catch (OperationCanceledException)
    {
        // Transaction automatically rolled back on timeout
        throw new TimeoutException($"Operation timed out after {timeoutSeconds} seconds");
    }
}
```

#### Transaction State Properties

```csharp
// Check if transaction has been committed
if (transaction.IsCommitted)
{
    // Transaction was successfully committed
}

// Check if transaction has been rolled back
if (transaction.IsRolledBack)
{
    // Transaction was rolled back
}

// Check if transaction is still active (not committed or rolled back)
if (transaction.IsActive)
{
    // Transaction is still active and can be committed or rolled back
}
```

#### Error Handling

The adapter throws `InvalidOperationException` in the following cases:

1. **Double Commit**: Attempting to commit an already committed transaction
2. **Commit After Rollback**: Attempting to commit a rolled back transaction
3. **Rollback After Commit**: Attempting to rollback a committed transaction
4. **Operations on Disposed Transaction**: Any operation on a disposed transaction

```csharp
public async Task HandleErrorsCorrectlyAsync()
{
    await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync();

    await _unitOfWork.SaveChangesAsync();
    await transaction.CommitAsync();

    // This will throw InvalidOperationException
    // await transaction.CommitAsync(); // Error: Already committed

    // This will throw InvalidOperationException
    // await transaction.RollbackAsync(); // Error: Already committed
}
```

#### When to Use Transaction Adapter vs Traditional

**Use Transaction Adapter When:**
- ? You have complex business logic with multiple exit points
- ? You want automatic rollback on exceptions
- ? You need to check transaction state during execution
- ? You prefer cleaner code without try-catch blocks
- ? You have conditional commit/rollback logic

**Use Traditional Method When:**
- ? You need direct access to `IDbContextTransaction`
- ? You're working with legacy code that uses the traditional pattern
- ? You need very fine-grained control over transaction behavior

#### Best Practices

1. **Always use `await using`** to ensure proper disposal:
   ```csharp
   await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync();
   ```

2. **Commit at the end** of successful operations:
   ```csharp
   await transaction.CommitAsync(); // Last line of successful path
   ```

3. **Explicit rollback is optional** but can improve code clarity:
   ```csharp
   if (validationFailed)
   {
       await transaction.RollbackAsync(); // Makes intent clear
       return false;
   }
   ```

4. **Use cancellation tokens** for long-running operations:
   ```csharp
   await transaction.CommitAsync(cancellationToken);
   ```

5. **Check transaction state** when needed:
   ```csharp
   if (transaction.IsActive)
   {
       await transaction.CommitAsync();
   }
   ```

6. **Don't suppress exceptions** in business logic - let the automatic rollback handle it:
   ```csharp
   // Good - exception propagates, auto-rollback happens
   await ProcessBusinessLogicAsync();
   
   // Bad - suppressing exception prevents proper error handling
   try { await ProcessBusinessLogicAsync(); } catch { /* ignored */ }
   ```

---

### No-Database Microservices (No-Op Unit of Work)

For microservices that don't use a database but still need `IUnitOfWork` for architectural consistency, CQRS patterns, or MediatR pipelines, use the **No-Op Unit of Work**.

#### Use Cases

- ? Azure Data Lake integrations
- ? Fabric Pipeline API services
- ? External API aggregators
- ? Message-only microservices
- ? File processing services
- ? Services consuming REST APIs
- ? Orchestration services
- ? Any non-database service requiring architectural alignment

#### Registration

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Register no-op Unit of Work (no database required)
builder.Services.AddNoOpUnitOfWork();

// Register your other services
builder.Services.AddSharedFoundation(builder.Configuration, typeof(ApplicationAssemblyMarker).Assembly);

var app = builder.Build();
app.Run();
```

#### Usage in Handlers/Services

```csharp
using Shared.Foundation.Application.Interfaces.UnitOfWork;

// Works seamlessly with MediatR/CQRS patterns
public class ProcessDataLakeCommandHandler : IRequestHandler<ProcessDataLakeCommand, Result>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IDataLakeService _dataLakeService;
    private readonly ILogger<ProcessDataLakeCommandHandler> _logger;

    public ProcessDataLakeCommandHandler(
        IUnitOfWork unitOfWork,
        IDataLakeService dataLakeService,
        ILogger<ProcessDataLakeCommandHandler> logger)
    {
        _unitOfWork = unitOfWork;
        _dataLakeService = dataLakeService;
        _logger = logger;
    }

    public async Task<Result> Handle(ProcessDataLakeCommand request, CancellationToken cancellationToken)
    {
        try
        {
            // Your business logic with external systems
            var data = await _dataLakeService.ReadDataAsync(request.Path);
            var transformed = TransformData(data);
            await _dataLakeService.WriteDataAsync(request.OutputPath, transformed);
            
            // No-op, safe to call (returns 0)
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            
            return Result.Success();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process data lake operation");
            return Result.Failure("Data processing failed");
        }
    }
}
```

#### Fabric Pipeline API Integration Example

```csharp
public class FabricPipelineService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly HttpClient _httpClient;

    public FabricPipelineService(IUnitOfWork unitOfWork, IHttpClientFactory httpClientFactory)
    {
        _unitOfWork = unitOfWork;
        _httpClient = httpClientFactory.CreateClient("FabricAPI");
    }

    public async Task<bool> TriggerPipelineAsync(string pipelineId, Dictionary<string, object> parameters)
    {
        // Call Fabric Pipeline API
        var request = new
        {
            PipelineId = pipelineId,
            Parameters = parameters,
            ExecutionMode = "Immediate"
        };

        var response = await _httpClient.PostAsJsonAsync("/pipelines/trigger", request);
        
        if (!response.IsSuccessStatusCode)
        {
            return false;
        }

        // No-op, maintains architectural consistency
        await _unitOfWork.SaveChangesAsync();
        
        return true;
    }
}
```

#### External API Aggregator Example

```csharp
public class OrderAggregationService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IOrderApiClient _orderApi;
    private readonly IInventoryApiClient _inventoryApi;
    private readonly IShippingApiClient _shippingApi;

    public OrderAggregationService(
        IUnitOfWork unitOfWork,
        IOrderApiClient orderApi,
        IInventoryApiClient inventoryApi,
        IShippingApiClient shippingApi)
    {
        _unitOfWork = unitOfWork;
        _orderApi = orderApi;
        _inventoryApi = inventoryApi;
        _shippingApi = shippingApi;
    }

    public async Task<OrderDetailsDto> GetCompleteOrderDetailsAsync(string orderId)
    {
        // Aggregate data from multiple external APIs
        var orderTask = _orderApi.GetOrderAsync(orderId);
        var inventoryTask = _inventoryApi.GetInventoryStatusAsync(orderId);
        var shippingTask = _shippingApi.GetShippingStatusAsync(orderId);

        await Task.WhenAll(orderTask, inventoryTask, shippingTask);

        var result = new OrderDetailsDto
        {
            Order = orderTask.Result,
            Inventory = inventoryTask.Result,
            Shipping = shippingTask.Result
        };

        // No-op, maintains consistency with DB-backed services
        await _unitOfWork.SaveChangesAsync();

        return result;
    }
}
```

#### Behavior Reference

| Operation | Behavior | Returns |
|-----------|----------|---------|
| `SaveChangesAsync()` | No-op | `0` (no changes) |
| `BeginTransactionAsync()` | Returns no-op transaction | No-op `IDbContextTransaction` |
| `BeginTransactionWithAdapterAsync()` | Returns no-op adapter | No-op `IUnitOfWorkTransaction` |
| `CommitTransactionAsync()` | No-op | Completes successfully |
| `RollbackTransactionAsync()` | No-op | Completes successfully |
| `Repository<T>()` | **Throws exception** | `InvalidOperationException` |

**Important Notes:**

1. **Repository access throws exception** - This is intentional to prevent misuse. If you need database access, use `AddPersistence<TContext>()` instead.

2. **Transactions are safe no-ops** - All transaction methods succeed without side effects, maintaining compatibility with existing code patterns.

3. **SaveChangesAsync returns 0** - Indicates no changes were made, consistent with Entity Framework behavior.

4. **No database connection** - Zero overhead, no connection strings required.

5. **Thread-safe** - Safe for concurrent operations.

#### Migration from Database to No-Op

If you're migrating a service from database to no-database:

```csharp
// Before (with database)
builder.Services.AddPersistence<YourDbContext>(builder.Configuration);

// After (without database)
builder.Services.AddNoOpUnitOfWork();

// Your handlers/services remain unchanged!
// IUnitOfWork injection works the same way
```

#### When NOT to Use No-Op Unit of Work

? Don't use if you need:
- Database operations (use `AddPersistence<TContext>()`)
- Repository pattern (use `AddPersistence<TContext>()`)
- Entity Framework features
- Transactions with actual rollback behavior
- Audit trail persistence

? Use when you need:
- Architectural consistency across microservices
- CQRS/MediatR pattern compatibility
- No database dependencies
- External API integrations only
- File processing or data lake operations

---

## Using Raw SQL Execution

### Overview

Shared.Foundation provides first-class support for raw SQL execution while maintaining Clean Architecture principles. Raw SQL is accessed through `IUnitOfWork.RawSql` and participates in Unit of Work transactions alongside repository operations.

**When to Use Raw SQL:**
- ? Bulk operations (INSERT/UPDATE/DELETE with complex criteria)
- ? Data transformation across layers (Medallion architecture: Raw ? Bronze ? Silver)
- ? Complex multi-table joins with dynamic filtering
- ? Database-specific features (CTEs, window functions, MERGE)
- ? Performance-critical operations requiring server-side execution

**When NOT to Use Raw SQL:**
- ? Simple CRUD operations (use Repository pattern)
- ? Operations requiring change tracking
- ? Type-safe queries available through LINQ
- ? Cross-database portable queries

### Register Query Provider

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Register queries at startup
builder.Services.AddQueryProvider(provider =>
{
    // Medallion architecture queries
    provider.RegisterQuery(
        "Medallion.Bronze.InsertClaims",
        @"INSERT INTO brnz_claims (sbmsn_id, clm_id, amt, uw_yr, lss_yr, ...)
          SELECT sbmsn_id, clm_id, amt, uw_yr, lss_yr, ...
          FROM raw_claims
          WHERE sbmsn_id = @submissionId
            AND NOT EXISTS (
                SELECT 1 FROM brnz_claims bc
                WHERE bc.sbmsn_id = raw_claims.sbmsn_id
                  AND bc.clm_id = raw_claims.clm_id
            )"
    );
    
    provider.RegisterQuery(
        "Medallion.Silver.DeleteBySegment",
        @"DELETE FROM slvr_claims
          WHERE rating_segment_id = @segmentId
            AND sbmsn_id = @submissionId"
    );
    
    provider.RegisterQuery(
        "Analytics.MonthlySummary",
        @"SELECT 
            uw_yr AS Year,
            MONTH(plcy_ffctv_dt) AS Month,
            COUNT(*) AS ClaimCount,
            SUM(amt) AS TotalAmount
          FROM slvr_claims
          WHERE uw_yr = @year
          GROUP BY uw_yr, MONTH(plcy_ffctv_dt)
          ORDER BY Month"
    );
});

var app = builder.Build();
app.Run();
```

### Basic Raw SQL Operations

#### Execute Non-Query (INSERT/UPDATE/DELETE)

```csharp
using Shared.Foundation.Application.Interfaces.UnitOfWork;

public class ProductService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<ProductService> _logger;

    public ProductService(IUnitOfWork unitOfWork, ILogger<ProductService> logger)
    {
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    // High-performance INSERT (insert-only) using bulk insert abstraction
    public async Task<int> BulkInsertProductsAsync(List<Product> products, CancellationToken ct)
    {
        await _unitOfWork.BulkInsert.BulkInsertAsync(
            products,
            new BulkInsertOptions { BatchSize = 10000, TimeoutSeconds = 120 },
            ct);

        // No SaveChangesAsync required unless you combined tracked repository work in this unit of work
        _logger.LogInformation("Bulk inserted {Count} products", products.Count);
        return products.Count;
    }

    // UPDATE with parameters
    public async Task UpdateProductPricesAsync(int categoryId, decimal multiplier)
    {
        var sql = @"
            UPDATE Products
            SET Price = Price * @multiplier,
                ModifiedAt = GETDATE()
            WHERE CategoryId = @categoryId";

        var rowsAffected = await _unitOfWork.RawSql.ExecuteNonQueryAsync(
            sql,
            new { categoryId, multiplier }
        );

        await _unitOfWork.SaveChangesAsync();
        
        _logger.LogInformation("Updated {Count} product prices in category {CategoryId}",
            rowsAffected, categoryId);
    }

    // DELETE with criteria
    public async Task DeleteDiscontinuedProductsAsync(DateTime beforeDate)
    {
        var sql = @"
            DELETE FROM Products
            WHERE IsDiscontinued = 1
              AND DiscontinuedDate < @beforeDate";

        var rowsAffected = await _unitOfWork.RawSql.ExecuteNonQueryAsync(
            sql,
            new { beforeDate }
        );

        await _unitOfWork.SaveChangesAsync();
        
        _logger.LogInformation("Deleted {Count} discontinued products", rowsAffected);
    }
}
```

#### Execute Query (SELECT with Typed Results)

```csharp
public class ReportingService
{
    private readonly IUnitOfWork _unitOfWork;

    public ReportingService(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    // Simple SELECT
    public async Task<List<ProductSummaryDto>> GetProductSummaryAsync(int categoryId)
    {
        var sql = @"
            SELECT 
                p.Id,
                p.Name,
                p.Price,
                c.Name AS CategoryName,
                COUNT(oi.Id) AS OrderCount,
                SUM(oi.Quantity) AS TotalQuantity
            FROM Products p
            INNER JOIN Categories c ON p.CategoryId = c.Id
            LEFT JOIN OrderItems oi ON p.Id = oi.ProductId
            WHERE p.CategoryId = @categoryId
            GROUP BY p.Id, p.Name, p.Price, c.Name
            HAVING COUNT(oi.Id) > 0
            ORDER BY TotalQuantity DESC";

        return await _unitOfWork.RawSql.ExecuteQueryAsync<ProductSummaryDto>(
            sql,
            new { categoryId }
        );
    }

    // Complex query with CTEs
    public async Task<List<MonthlyRevenueDto>> GetMonthlyRevenueAsync(int year)
    {
        var sql = @"
            WITH MonthlySales AS (
                SELECT 
                    MONTH(o.OrderDate) AS Month,
                    SUM(oi.Quantity * oi.Price) AS Revenue
                FROM Orders o
                INNER JOIN OrderItems oi ON o.Id = oi.OrderId
                WHERE YEAR(o.OrderDate) = @year
                  AND o.Status = 'Completed'
                GROUP BY MONTH(o.OrderDate)
            )
            SELECT 
                Month,
                Revenue,
                LAG(Revenue) OVER (ORDER BY Month) AS PreviousMonthRevenue,
                Revenue - LAG(Revenue) OVER (ORDER BY Month) AS RevenueChange
            FROM MonthlySales
            ORDER BY Month";

        return await _unitOfWork.RawSql.ExecuteQueryAsync<MonthlyRevenueDto>(
            sql,
            new { year }
        );
    }
}

// DTOs for result mapping
public class ProductSummaryDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public int OrderCount { get; set; }
    public int TotalQuantity { get; set; }
}

public class MonthlyRevenueDto
{
    public int Month { get; set; }
    public decimal Revenue { get; set; }
    public decimal? PreviousMonthRevenue { get; set; }
    public decimal? RevenueChange { get; set; }
}
```

#### Execute Scalar (Single Value)

```csharp
public class StatisticsService
{
    private readonly IUnitOfWork _unitOfWork;

    public StatisticsService(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    // Get count
    public async Task<int> GetActiveProductCountAsync()
    {
        var sql = "SELECT COUNT(*) FROM Products WHERE IsActive = 1";
        
        return await _unitOfWork.RawSql.ExecuteScalarAsync<int>(sql);
    }

    // Get sum
    public async Task<decimal> GetTotalRevenueAsync(int year)
    {
        var sql = @"
            SELECT SUM(oi.Quantity * oi.Price)
            FROM Orders o
            INNER JOIN OrderItems oi ON o.Id = oi.OrderId
            WHERE YEAR(o.OrderDate) = @year
              AND o.Status = 'Completed'";

        return await _unitOfWork.RawSql.ExecuteScalarAsync<decimal>(
            sql,
            new { year }
        ) ?? 0m;
    }

    // Get average
    public async Task<decimal> GetAverageOrderValueAsync()
    {
        var sql = @"
            SELECT AVG(TotalAmount)
            FROM (
                SELECT SUM(oi.Quantity * oi.Price) AS TotalAmount
                FROM Orders o
                INNER JOIN OrderItems oi ON o.Id = oi.OrderId
                GROUP BY o.Id
            ) AS OrderTotals";

        return await _unitOfWork.RawSql.ExecuteScalarAsync<decimal>(sql) ?? 0m;
    }

    // Check existence
    public async Task<bool> ProductExistsAsync(string sku)
    {
        var sql = "SELECT CASE WHEN EXISTS(SELECT 1 FROM Products WHERE SKU = @sku) THEN 1 ELSE 0 END";
        
        var result = await _unitOfWork.RawSql.ExecuteScalarAsync<int>(
            sql,
            new { sku }
        );
        
        return result == 1;
    }
}
```

### Using Query Keys (Named Queries)

```csharp
public class MedallionArchitectureService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<MedallionArchitectureService> _logger;

    public MedallionArchitectureService(
        IUnitOfWork unitOfWork,
        ILogger<MedallionArchitectureService> logger)
    {
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    // Execute by query key
    public async Task<int> CopyRawToBronzeClaimsAsync(int submissionId, string userId)
    {
        var rowsAffected = await _unitOfWork.RawSql.ExecuteByKeyAsync(
            "Medallion.Bronze.InsertClaims",
            new { submissionId, userId }
        );

        await _unitOfWork.SaveChangesAsync();
        
        _logger.LogInformation(
            "Copied {Count} claims from raw to bronze for submission {SubmissionId}",
            rowsAffected, submissionId);
        
        return rowsAffected;
    }

    // Execute query by key with typed results
    public async Task<List<MonthlyClaimSummary>> GetMonthlyClaimSummaryAsync(int year)
    {
        return await _unitOfWork.RawSql.ExecuteQueryByKeyAsync<MonthlyClaimSummary>(
            "Analytics.MonthlySummary",
            new { year }
        );
    }

    // Complex multi-step medallion transformation
    public async Task<MedallionTransformResult> TransformSubmissionDataAsync(int submissionId)
    {
        var result = new MedallionTransformResult { SubmissionId = submissionId };

        // Step 1: Raw ? Bronze (Claims)
        result.BronzeClaimsInserted = await _unitOfWork.RawSql.ExecuteByKeyAsync(
            "Medallion.Bronze.InsertClaims",
            new { submissionId, userId = "system" }
        );

        // Step 2: Raw ? Bronze (Exposure/GWP)
        result.BronzeExposureInserted = await _unitOfWork.RawSql.ExecuteByKeyAsync(
            "Medallion.Bronze.InsertExposure",
            new { submissionId, userId = "system" }
        );

        // Step 3: Bronze ? Silver (with segment filtering)
        result.SilverClaimsInserted = await _unitOfWork.RawSql.ExecuteByKeyAsync(
            "Medallion.Silver.InsertClaims",
            new { submissionId, userId = "system" }
        );

        await _unitOfWork.SaveChangesAsync();
        
        _logger.LogInformation(
            "Medallion transformation complete: Bronze Claims={BronzeClaims}, Bronze Exposure={BronzeExposure}, Silver Claims={SilverClaims}",
            result.BronzeClaimsInserted, result.BronzeExposureInserted, result.SilverClaimsInserted);

        return result;
    }
}

public class MedallionTransformResult
{
    public int SubmissionId { get; set; }
    public int BronzeClaimsInserted { get; set; }
    public int BronzeExposureInserted { get; set; }
    public int SilverClaimsInserted { get; set; }
}

public class MonthlyClaimSummary
{
    public int Year { get; set; }
    public int Month { get; set; }
    public int ClaimCount { get; set; }
    public decimal TotalAmount { get; set; }
}
```

### Transaction Integration: Mixed Repository & Raw SQL

```csharp
public class OrderProcessingService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<OrderProcessingService> _logger;

    public OrderProcessingService(
        IUnitOfWork unitOfWork,
        ILogger<OrderProcessingService> logger)
    {
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    // Pattern: Repository + Raw SQL in single transaction
    public async Task ProcessOrderAsync(int orderId, ProcessOrderRequest request)
    {
        await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync();

        try
        {
            // 1. Repository operation (EF Core change tracking)
            var order = await _unitOfWork.Repository<Order>().GetByIdAsync(orderId)
                ?? throw new NotFoundException($"Order {orderId} not found");

            order.Status = "Processing";
            order.ProcessedAt = DateTime.UtcNow;
            order.ProcessedBy = request.UserId;
            
            _unitOfWork.Repository<Order>().Update(order);

            // 2. Raw SQL bulk operation (update inventory)
            var inventoryUpdated = await _unitOfWork.RawSql.ExecuteNonQueryAsync(
                @"UPDATE Inventory
                  SET Quantity = Quantity - oi.Quantity,
                      ReservedQuantity = ReservedQuantity - oi.Quantity,
                      ModifiedAt = GETDATE()
                  FROM Inventory inv
                  INNER JOIN OrderItems oi ON inv.ProductId = oi.ProductId
                  WHERE oi.OrderId = @orderId",
                new { orderId }
            );

            // 3. Raw SQL audit log insertion
            await _unitOfWork.RawSql.ExecuteNonQueryAsync(
                @"INSERT INTO OrderAuditLog (OrderId, Action, UserId, CreatedAt)
                  VALUES (@orderId, @action, @userId, GETDATE())",
                new { orderId, action = "Processed", userId = request.UserId }
            );

            // 4. Raw SQL notification creation
            await _unitOfWork.RawSql.ExecuteNonQueryAsync(
                @"INSERT INTO Notifications (UserId, Message, Type, CreatedAt)
                  SELECT 
                      o.CustomerId,
                      'Your order #' + CAST(o.Id AS VARCHAR) + ' is being processed',
                      'OrderUpdate',
                      GETDATE()
                  FROM Orders o
                  WHERE o.Id = @orderId",
                new { orderId }
            );

            // Commit all changes (EF + raw SQL)
            await _unitOfWork.SaveChangesAsync();
            await transaction.CommitAsync();

            _logger.LogInformation(
                "Order {OrderId} processed successfully. Inventory updated: {Count} items",
                orderId, inventoryUpdated);
        }
        catch (Exception ex)
        {
            // Automatic rollback via transaction adapter
            _logger.LogError(ex, "Failed to process order {OrderId}", orderId);
            throw;
        }
    }

    // Pattern: Conditional raw SQL based on repository query
    public async Task ArchiveOldOrdersAsync(int daysOld)
    {
        await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync();

        // 1. Get orders to archive using repository
        var cutoffDate = DateTime.UtcNow.AddDays(-daysOld);
        var ordersToArchive = await _unitOfWork.Repository<Order>()
            .FindAsync(o => o.Status == "Completed" && o.CompletedAt < cutoffDate);

        if (!ordersToArchive.Any())
        {
            _logger.LogInformation("No orders to archive");
            return;
        }

        var orderIds = ordersToArchive.Select(o => o.Id).ToList();
        _logger.LogInformation("Archiving {Count} orders", orderIds.Count);

        // 2. Bulk copy to archive table using raw SQL
        var archived = await _unitOfWork.RawSql.ExecuteNonQueryAsync(
            @"INSERT INTO OrdersArchive
              SELECT * FROM Orders WHERE Id IN (SELECT value FROM STRING_SPLIT(@orderIds, ','))",
            new { orderIds = string.Join(",", orderIds) }
        );

        // 3. Delete from active table using raw SQL
        var deleted = await _unitOfWork.RawSql.ExecuteNonQueryAsync(
            @"DELETE FROM Orders WHERE Id IN (SELECT value FROM STRING_SPLIT(@orderIds, ','))",
            new { orderIds = string.Join(",", orderIds) }
        );

        await _unitOfWork.SaveChangesAsync();
        await transaction.CommitAsync();

        _logger.LogInformation(
            "Archived and deleted {Count} orders older than {Days} days",
            deleted, daysOld);
    }
}

public class ProcessOrderRequest
{
    public string UserId { get; set; } = string.Empty;
}
```

### MediatR Integration with Raw SQL

```csharp
// Command
public record CopyDataFromBronzeToSilverCommand(int SubmissionId, string UserId) 
    : ICommand<CopyDataResult>;

public class CopyDataResult
{
    public int ClaimsInserted { get; set; }
    public int ExposureInserted { get; set; }
    public int TriangleDimensionsInserted { get; set; }
}

// Handler
public class CopyDataFromBronzeToSilverHandler 
    : ICommandHandler<CopyDataFromBronzeToSilverCommand, CopyDataResult>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<CopyDataFromBronzeToSilverHandler> _logger;

    public CopyDataFromBronzeToSilverHandler(
        IUnitOfWork unitOfWork,
        ILogger<CopyDataFromBronzeToSilverHandler> logger)
    {
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<CopyDataResult> Handle(
        CopyDataFromBronzeToSilverCommand request,
        CancellationToken cancellationToken)
    {
        _logger.LogInformation(
            "Copying data from bronze to silver for submission {SubmissionId}",
            request.SubmissionId);

        var result = new CopyDataResult();

        // TransactionBehavior automatically wraps this in a transaction
        var parameters = new 
        { 
            submissionId = request.SubmissionId, 
            userId = request.UserId 
        };

        result.ClaimsInserted = await _unitOfWork.RawSql.ExecuteByKeyAsync(
            "Medallion.Silver.InsertClaims",
            parameters,
            cancellationToken
        );

        result.ExposureInserted = await _unitOfWork.RawSql.ExecuteByKeyAsync(
            "Medallion.Silver.InsertExposure",
            parameters,
            cancellationToken
        );

        result.TriangleDimensionsInserted = await _unitOfWork.RawSql.ExecuteByKeyAsync(
            "Medallion.Silver.InsertTriangleDimensions",
            parameters,
            cancellationToken
        );

        _logger.LogInformation(
            "Data copy complete: Claims={Claims}, Exposure={Exposure}, Triangles={Triangles}",
            result.ClaimsInserted, result.ExposureInserted, result.TriangleDimensionsInserted);

        return result;
    }
}

// Controller
[ApiController]
[Route("api/[controller]")]
public class DataIngestionController : ControllerBase
{
    private readonly IMediator _mediator;

    public DataIngestionController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpPost("copy-bronze-to-silver")]
    public async Task<IActionResult> CopyBronzeToSilver(
        [FromBody] CopyDataRequest request)
    {
        var command = new CopyDataFromBronzeToSilverCommand(
            request.SubmissionId,
            User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "anonymous"
        );

        var result = await _mediator.Send(command);

        return Ok(new
        {
            success = true,
            result.ClaimsInserted,
            result.ExposureInserted,
            result.TriangleDimensionsInserted
        });
    }
}

public class CopyDataRequest
{
    public int SubmissionId { get; set; }
}
```

### Best Practices

#### 1. Always Use Parameterization

```csharp
// ? CORRECT: Parameterized query
await _unitOfWork.RawSql.ExecuteNonQueryAsync(
    "DELETE FROM Products WHERE CategoryId = @categoryId",
    new { categoryId = userInput }
);

// ? WRONG: SQL injection risk (don't use string interpolation/concatenation)
var sql = $"DELETE FROM Products WHERE CategoryId = {userInput}";
await _unitOfWork.RawSql.ExecuteNonQueryAsync(sql);
```

#### 2. Use Query Keys for Reusability

```csharp
// ? CORRECT: Query registered centrally
await _unitOfWork.RawSql.ExecuteByKeyAsync("Products.Delete", new { id });

// ? WRONG: SQL duplicated across services
var sql = "DELETE FROM Products WHERE Id = @id";
await _unitOfWork.RawSql.ExecuteNonQueryAsync(sql, new { id });
```

#### 3. Leverage Transactions

```csharp
// ? CORRECT: Explicit transaction for multi-step operations
await using var transaction = await _unitOfWork.BeginTransactionWithAdapterAsync();
await _unitOfWork.RawSql.ExecuteNonQueryAsync(sql1, params1);
await _unitOfWork.RawSql.ExecuteNonQueryAsync(sql2, params2);
await _unitOfWork.SaveChangesAsync();
await transaction.CommitAsync();
```

#### 4. Log Execution Details

```csharp
// Logger is automatically injected in RawSqlExecutor
// Pre-execution: "Executing raw SQL: INSERT INTO..."
// Post-execution: "Raw SQL executed successfully | Rows Affected: 100 | Duration: 245ms"
// On error: "Raw SQL execution failed | Duration: 120ms | SQL: INSERT INTO..."
```

#### 5. Handle Nulls Properly

```csharp
// Result mapping handles DBNull automatically
public class ProductDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal? Price { get; set; }  // Nullable for NULL database values
}
```

#### 6. Use Idempotent Operations

```csharp
// ? CORRECT: NOT EXISTS guard prevents duplicates
var sql = @"
    INSERT INTO brnz_claims (sbmsn_id, clm_id, amt)
    SELECT sbmsn_id, clm_id, amt
    FROM raw_claims
    WHERE sbmsn_id = @submissionId
      AND NOT EXISTS (
          SELECT 1 FROM brnz_claims bc
          WHERE bc.sbmsn_id = raw_claims.sbmsn_id
            AND bc.clm_id = raw_claims.clm_id
      )";
```

### Performance Considerations

**Bulk Operations:**
- Use `IUnitOfWork.BulkInsert` for high-volume insert-only scenarios; it is provider-optimized and transaction-aware without exposing DbContext
- Use raw SQL for set-based updates/deletes or complex insert-select transformations
- Server-side execution eliminates network round-trips
- Single operation vs. N repository calls

**Complex Queries:**
- CTEs and window functions not available in LINQ
- Database-specific optimizations (query hints, table partitioning)
- Compiled execution plans for repeated queries

**Monitoring:**
- Check logs for execution times
- Identify slow queries (> 1000ms)
- Use database profiling tools (SQL Server Profiler, pg_stat_statements)

---

## Using Redis Caching

### Basic Caching Operations

```csharp
using Shared.Foundation.Application.Interfaces.Caching;

public class ProductService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICacheService _cache;

    public ProductService(IUnitOfWork unitOfWork, ICacheService cache)
    {
        _unitOfWork = unitOfWork;
        _cache = cache;
    }

    // Get with caching
    public async Task<Product?> GetProductAsync(int id)
    {
        var cacheKey = $"product:{id}";
        
        // Try cache first
        var product = await _cache.GetAsync<Product>(cacheKey);
        if (product != null)
        {
            return product;
        }

        // Cache miss - get from database
        product = await _unitOfWork.Repository<Product>().GetByIdAsync(id);
        
        // Store in cache
        if (product != null)
        {
            await _cache.SetAsync(cacheKey, product, TimeSpan.FromMinutes(30));
        }

        return product;
    }

    // Get or Create pattern (simpler)
    public async Task<Product?> GetProductSimpleAsync(int id)
    {
        return await _cache.GetOrCreateAsync(
            key: $"product:{id}",
            factory: async () => await _unitOfWork.Repository<Product>().GetByIdAsync(id),
            expiration: TimeSpan.FromMinutes(30));
    }

    // Update with cache invalidation
    public async Task UpdateProductAsync(Product product)
    {
        _unitOfWork.Repository<Product>().Update(product);
        await _unitOfWork.SaveChangesAsync();

        // Update cache
        await _cache.SetAsync($"product:{product.Id}", product, TimeSpan.FromMinutes(30));
    }

    // Delete with cache removal
    public async Task DeleteProductAsync(int id)
    {
        var product = await _unitOfWork.Repository<Product>().GetByIdAsync(id);
        if (product != null)
        {
            _unitOfWork.Repository<Product>().Remove(product);
            await _unitOfWork.SaveChangesAsync();
        }

        // Remove from cache
        await _cache.RemoveAsync($"product:{id}");
    }

    // Check cache existence
    public async Task<bool> IsProductCachedAsync(int id)
    {
        return await _cache.ExistsAsync($"product:{id}");
    }

    // Refresh cache expiration
    public async Task RefreshProductCacheAsync(int id)
    {
        await _cache.RefreshAsync($"product:{id}", TimeSpan.FromMinutes(30));
    }
}
```

### Batch Caching Operations

```csharp
public class ProductService
{
    private readonly ICacheService _cache;

    // Get multiple items
    public async Task<Dictionary<int, Product?>> GetProductsAsync(List<int> ids)
    {
        var keys = ids.Select(id => $"product:{id}");
        var cachedProducts = await _cache.GetManyAsync<Product>(keys);
        
        return cachedProducts.ToDictionary(
            kvp => int.Parse(kvp.Key.Split(':').Last()),
            kvp => kvp.Value);
    }

    // Set multiple items
    public async Task CacheProductsAsync(List<Product> products)
    {
        var items = products.ToDictionary(
            p => $"product:{p.Id}",
            p => p);
        
        await _cache.SetManyAsync(items, TimeSpan.FromMinutes(30));
    }
}
```

---

## Using Identity & Authentication

### Create Identity DbContext

```csharp
using Microsoft.AspNetCore.Identity;
using Shared.Foundation.Infrastructure.Identity;

public class ApplicationUser : IdentityUser
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
}

public class YourIdentityDbContext : IdentityDbContextBase<ApplicationUser>
{
    public YourIdentityDbContext(DbContextOptions<YourIdentityDbContext> options)
        : base(options)
    {
    }
}
```

### Using Identity Service

```csharp
using Shared.Foundation.Application.Interfaces.Identity;

public class AccountService
{
    private readonly IIdentityService<ApplicationUser> _identityService;

    public AccountService(IIdentityService<ApplicationUser> identityService)
    {
        _identityService = identityService;
    }

    // Register user
    public async Task<(bool Success, string[] Errors)> RegisterAsync(string email, string password)
    {
        var user = new ApplicationUser
        {
            UserName = email,
            Email = email
        };

        return await _identityService.CreateUserAsync(user, password);
    }

    // Login
    public async Task<ApplicationUser?> LoginAsync(string email, string password)
    {
        var user = await _identityService.FindByEmailAsync(email);
        
        if (user != null && await _identityService.CheckPasswordAsync(user, password))
        {
            return user;
        }

        return null;
    }

    // Add to role
    public async Task<(bool Success, string[] Errors)> AddToRoleAsync(string userId, string role)
    {
        var user = await _identityService.FindByIdAsync(userId);
        if (user == null)
        {
            return (false, new[] { "User not found" });
        }

        return await _identityService.AddToRoleAsync(user, role);
    }

    // Get user roles
    public async Task<IList<string>> GetUserRolesAsync(string userId)
    {
        var user = await _identityService.FindByIdAsync(userId);
        if (user == null)
        {
            return new List<string>();
        }

        return await _identityService.GetRolesAsync(user);
    }
}
```

---

## Using JWT Authentication

### Generate JWT Token

```csharp
using System.Security.Claims;
using Shared.Foundation.Application.Interfaces.Security;

public class AuthenticationService
{
    private readonly IJwtTokenService _jwtTokenService;
    private readonly IIdentityService<ApplicationUser> _identityService;

    public AuthenticationService(
        IJwtTokenService jwtTokenService,
        IIdentityService<ApplicationUser> identityService)
    {
        _jwtTokenService = jwtTokenService;
        _identityService = identityService;
    }

    // Generate token
    public async Task<string> GenerateTokenAsync(ApplicationUser user)
    {
        var roles = await _identityService.GetRolesAsync(user);
        
        var additionalClaims = new List<Claim>
        {
            new Claim(ClaimTypes.Email, user.Email!),
            new Claim("FirstName", user.FirstName),
            new Claim("LastName", user.LastName)
        };

        // Add role claims
        foreach (var role in roles)
        {
            additionalClaims.Add(new Claim(ClaimTypes.Role, role));
        }

        return _jwtTokenService.GenerateToken(
            userId: user.Id,
            userName: user.UserName!,
            additionalClaims: additionalClaims);
    }

    // Validate token
    public bool ValidateToken(string token)
    {
        var principal = _jwtTokenService.ValidateToken(token);
        return principal != null;
    }

    // Get user ID from token
    public string? GetUserIdFromToken(string token)
    {
        return _jwtTokenService.GetUserIdFromToken(token);
    }

    // Check if token is expired
    public bool IsTokenExpired(string token)
    {
        return _jwtTokenService.IsTokenExpired(token);
    }
}
```

### Protecting API Endpoints

```csharp
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

[ApiController]
[Route("api/[controller]")]
public class ProductsController : ControllerBase
{
    // Requires authentication
    [Authorize]
    [HttpGet]
    public async Task<IActionResult> GetProducts()
    {
        // User is authenticated
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        // ...
    }

    // Requires specific role
    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> CreateProduct([FromBody] Product product)
    {
        // Only Admin users can access
        // ...
    }

    // Multiple roles
    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateProduct(int id, [FromBody] Product product)
    {
        // Admin or Manager can access
        // ...
    }
}
```

---

## Using SignalR Real-Time Communication

### Overview

Shared.Foundation provides a complete SignalR infrastructure with:
- **BaseNotificationHub**: Pre-built hub with authentication, presence tracking, and messaging
- **IPresenceTracker**: Track online users and their connections
- **Provider-based scale-out**: InMemory, Azure SignalR Service, or Redis backplane
- **System.Text.Json**: Native JSON serialization (no Newtonsoft.Json)

### Register SignalR Services

#### Single Server Setup

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Add SignalR with presence tracking
builder.Services.AddSignalRWithPresenceTracking(builder.Configuration);

var app = builder.Build();

// Map SignalR hubs
app.MapHub<NotificationHub>("/hubs/notifications");

app.Run();
```

#### Production Setup (Azure SignalR Service)

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Configure SignalR provider through configuration:
// SignalR:Provider = Azure
// ConnectionStrings:AzureSignalR = Endpoint=...;AccessKey=...;Version=1.0;
builder.Services.AddSignalRWithPresenceTracking(builder.Configuration);

var app = builder.Build();

// Map SignalR hubs
app.MapHub<NotificationHub>("/hubs/notifications");

app.Run();
```

#### Optional Redis Backplane Setup

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Explicit Redis registration is still supported.
builder.Services.AddSignalRWithRedisBackplane(builder.Configuration);

var app = builder.Build();

// Map SignalR hubs
app.MapHub<NotificationHub>("/hubs/notifications");

app.Run();
```

### Create Your SignalR Hub

Extend the `BaseNotificationHub` to inherit all built-in functionality:

```csharp
using Shared.Foundation.Infrastructure.SignalR;
using Microsoft.AspNetCore.SignalR;

[Authorize] // Requires authentication (inherits from BaseNotificationHub)
public class NotificationHub : BaseNotificationHub
{
    private readonly ILogger<NotificationHub> _logger;

    public NotificationHub(
        ILogger<NotificationHub> logger,
        IPresenceTracker presenceTracker)
        : base(logger, presenceTracker)
    {
        _logger = logger;
    }

    // Custom methods
    public async Task SendOrderUpdate(string orderId, string status)
    {
        _logger.LogInformation("Sending order update: {OrderId} - {Status}", orderId, status);
        
        // Send to all clients
        await Clients.All.SendAsync("ReceiveOrderUpdate", new
        {
            OrderId = orderId,
            Status = status,
            Timestamp = DateTime.UtcNow
        });
    }

    public async Task SendPrivateMessage(string recipientUserId, string message)
    {
        var senderUserId = GetUserId(); // From BaseNotificationHub
        
        // Send to specific user
        await Clients.User(recipientUserId).SendAsync("ReceivePrivateMessage", new
        {
            From = senderUserId,
            Message = message,
            Timestamp = DateTime.UtcNow
        });
    }

    public async Task BroadcastAlert(string alertMessage)
    {
        // Send to all connected clients
        await Clients.All.SendAsync("ReceiveAlert", new
        {
            Message = alertMessage,
            Severity = "High",
            Timestamp = DateTime.UtcNow
        });
    }
}
```

### Built-in BaseNotificationHub Methods

The `BaseNotificationHub` provides these methods out-of-the-box:

```csharp
// Lifecycle methods (automatic)
OnConnectedAsync()      // Tracks user presence, logs connection, notifies others
OnDisconnectedAsync()   // Cleanup, marks offline, notifies others

// Messaging methods (call from your hub or clients)
SendNotificationToUser(string userId, string message)
SendNotificationToAll(string message)
SendNotificationToGroup(string groupName, string message)

// Group management
JoinGroup(string groupName)
LeaveGroup(string groupName)

// Utility
GetUserId()  // Extracts user ID from JWT claims
```

### Client-Side Integration (JavaScript/TypeScript)

```typescript
import * as signalR from '@microsoft/signalr';

// Create connection with authentication
const connection = new signalR.HubConnectionBuilder()
    .withUrl('/hubs/notifications', {
        accessTokenFactory: () => getAccessToken() // Your JWT token
    })
    .withAutomaticReconnect()
    .configureLogging(signalR.LogLevel.Information)
    .build();

// Handle connection events
connection.onreconnecting(() => {
    console.log('Reconnecting to SignalR...');
});

connection.onreconnected((connectionId) => {
    console.log('Reconnected to SignalR:', connectionId);
});

connection.onclose((error) => {
    console.error('SignalR connection closed:', error);
});

// Listen for notifications
connection.on('ReceiveNotification', (message) => {
    console.log('Notification:', message);
    // Update UI
});

connection.on('ReceiveOrderUpdate', (data) => {
    console.log('Order Update:', data.OrderId, data.Status);
    // Update order status in UI
});

connection.on('ReceivePrivateMessage', (data) => {
    console.log('Private message from', data.From, ':', data.Message);
    // Display message
});

connection.on('UserOnline', (userId) => {
    console.log('User came online:', userId);
    // Update presence indicator
});

connection.on('UserOffline', (userId) => {
    console.log('User went offline:', userId);
    // Update presence indicator
});

// Start connection
async function startConnection() {
    try {
        await connection.start();
        console.log('SignalR connected');
        
        // Join groups if needed
        await connection.invoke('JoinGroup', 'orders');
    } catch (err) {
        console.error('Error starting SignalR:', err);
        setTimeout(startConnection, 5000); // Retry after 5 seconds
    }
}

startConnection();

// Send messages
async function sendOrderUpdate(orderId: string, status: string) {
    try {
        await connection.invoke('SendOrderUpdate', orderId, status);
    } catch (err) {
        console.error('Error sending order update:', err);
    }
}

// Send private message
async function sendPrivateMessage(recipientId: string, message: string) {
    try {
        await connection.invoke('SendPrivateMessage', recipientId, message);
    } catch (err) {
        console.error('Error sending private message:', err);
    }
}
```

### Client-Side Integration (C# / Blazor)

```csharp
using Microsoft.AspNetCore.SignalR.Client;

public class SignalRService : IAsyncDisposable
{
    private HubConnection? _hubConnection;
    private readonly ILogger<SignalRService> _logger;
    private readonly string _accessToken;

    public SignalRService(ILogger<SignalRService> logger, string accessToken)
    {
        _logger = logger;
        _accessToken = accessToken;
    }

    public async Task StartAsync(string hubUrl)
    {
        _hubConnection = new HubConnectionBuilder()
            .WithUrl(hubUrl, options =>
            {
                options.AccessTokenProvider = () => Task.FromResult(_accessToken)!;
            })
            .WithAutomaticReconnect()
            .Build();

        // Register event handlers
        _hubConnection.On<string>("ReceiveNotification", (message) =>
        {
            _logger.LogInformation("Notification: {Message}", message);
            // Handle notification
        });

        _hubConnection.On<object>("ReceiveOrderUpdate", (data) =>
        {
            _logger.LogInformation("Order update received");
            // Handle order update
        });

        await _hubConnection.StartAsync();
        _logger.LogInformation("SignalR connected");
    }

    public async Task SendOrderUpdateAsync(string orderId, string status)
    {
        if (_hubConnection is not null)
        {
            await _hubConnection.InvokeAsync("SendOrderUpdate", orderId, status);
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (_hubConnection is not null)
        {
            await _hubConnection.DisposeAsync();
        }
    }
}
```

### Using Presence Tracker

Track online users and their connections:

```csharp
using Shared.Foundation.Application.Interfaces.SignalR;

public class UserPresenceService
{
    private readonly IPresenceTracker _presenceTracker;

    public UserPresenceService(IPresenceTracker presenceTracker)
    {
        _presenceTracker = presenceTracker;
    }

    // Get all online users
    public async Task<string[]> GetOnlineUsersAsync()
    {
        return await _presenceTracker.GetOnlineUsers();
    }

    // Get connections for a specific user
    public async Task<List<string>> GetUserConnectionsAsync(string userId)
    {
        return await _presenceTracker.GetConnectionsForUser(userId);
    }

    // Check if user is online
    public async Task<bool> IsUserOnlineAsync(string userId)
    {
        var connections = await _presenceTracker.GetConnectionsForUser(userId);
        return connections.Any();
    }
}
```

### SignalR Configuration Options

Configure SignalR behavior in `Program.cs`:

```csharp
builder.Services.AddSignalRWithPresenceTracking(builder.Configuration, options =>
{
    // Client timeout (connection will close if no message received)
    options.ClientTimeoutInterval = TimeSpan.FromSeconds(60);
    
    // Keep-alive interval (server sends ping)
    options.KeepAliveInterval = TimeSpan.FromSeconds(15);
    
    // Handshake timeout
    options.HandshakeTimeout = TimeSpan.FromSeconds(15);
    
    // Maximum message size (in bytes)
    options.MaximumReceiveMessageSize = 128 * 1024; // 128 KB
    
    // Enable detailed errors in development
    options.EnableDetailedErrors = builder.Environment.IsDevelopment();
});
```

---

## Using Okta Authentication & Authorization

### Overview

Shared.Foundation provides complete Okta integration with:
- **JWT Bearer Authentication**: Validates tokens from Okta authorization server
- **Scope-Based Authorization**: Automatically creates policies for configured scopes
- **SignalR Token Extraction**: Supports query string tokens for WebSocket connections
- **Claims Mapping**: Configurable claim type mappings

### Configure Okta in appsettings.json

```json
{
  "Okta": {
    "Issuer": "https://your-domain.okta.com/oauth2/default",
    "Audience": "api://default",
    "ClaimTypes": {
      "Scope": "scp",
      "Name": "name",
      "Role": "groups"
    },
    "Scopes": {
      "read": "Read access to resources",
      "write": "Write access to resources",
      "delete": "Delete access to resources",
      "admin": "Administrative access"
    },
    "RequireHttpsMetadata": true,
    "ClockSkewMinutes": 5
  }
}
```

### Register Okta Authentication

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Add Okta JWT authentication
builder.Services.AddOktaAuthentication(builder.Configuration);

var app = builder.Build();

// Add authentication middleware
app.UseAuthentication();
app.UseAuthorization();

app.Run();
```

### Register Okta Authorization (Scope-Based Policies)

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Add both authentication and authorization
builder.Services.AddOktaAuthenticationAndAuthorization(builder.Configuration);

var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();

app.Run();
```

### Protect Endpoints with Okta Scopes

```csharp
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

[ApiController]
[Route("api/[controller]")]
[Authorize] // Requires valid Okta token
public class ProductsController : ControllerBase
{
    // Requires 'read' scope
    [Authorize(Policy = "read")]
    [HttpGet]
    public async Task<IActionResult> GetProducts()
    {
        // User has 'read' scope in their Okta token
        var userId = User.FindFirst("sub")?.Value;
        var userName = User.FindFirst("name")?.Value;
        var scopes = User.FindFirst("scp")?.Value; // Space-separated scopes
        
        return Ok(new { userId, userName, scopes });
    }

    // Requires 'write' scope
    [Authorize(Policy = "write")]
    [HttpPost]
    public async Task<IActionResult> CreateProduct([FromBody] Product product)
    {
        // User has 'write' scope
        return Ok();
    }

    // Requires 'delete' scope
    [Authorize(Policy = "delete")]
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteProduct(int id)
    {
        // User has 'delete' scope
        return NoContent();
    }

    // Requires 'admin' scope
    [Authorize(Policy = "admin")]
    [HttpPost("import")]
    public async Task<IActionResult> ImportProducts([FromBody] List<Product> products)
    {
        // User has 'admin' scope
        return Ok();
    }
}
```

### Minimal API with Okta Scopes

```csharp
app.MapGet("/api/products", async () =>
{
    return Results.Ok(new[] { "Product1", "Product2" });
})
.RequireAuthorization("read");

app.MapPost("/api/products", async (Product product) =>
{
    return Results.Created($"/api/products/{product.Id}", product);
})
.RequireAuthorization("write");

app.MapDelete("/api/products/{id}", async (int id) =>
{
    return Results.NoContent();
})
.RequireAuthorization("delete");
```

### Access User Claims in Services

```csharp
using System.Security.Claims;
using Microsoft.AspNetCore.Http;

public class OrderService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public OrderService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public async Task<Order> CreateOrderAsync(Order order)
    {
        var user = _httpContextAccessor.HttpContext?.User;
        
        if (user?.Identity?.IsAuthenticated == true)
        {
            // Get Okta user ID (sub claim)
            var userId = user.FindFirst("sub")?.Value;
            
            // Get user name
            var userName = user.FindFirst("name")?.Value;
            
            // Get user email
            var email = user.FindFirst("email")?.Value;
            
            // Get scopes (space-separated string)
            var scopes = user.FindFirst("scp")?.Value?.Split(' ');
            
            // Get groups/roles
            var groups = user.FindAll("groups").Select(c => c.Value).ToList();
            
            order.CreatedBy = userId;
            order.CreatedByName = userName;
            
            // Check if user has specific scope
            var hasWriteScope = scopes?.Contains("write") == true;
            
            if (!hasWriteScope)
            {
                throw new UnauthorizedAccessException("Write scope required");
            }
        }
        
        // Save order...
        return order;
    }
}
```

### Okta + SignalR Integration

SignalR automatically extracts JWT tokens from query strings:

```typescript
// Client-side: Pass token in query string for WebSocket
const connection = new signalR.HubConnectionBuilder()
    .withUrl('/hubs/notifications', {
        accessTokenFactory: () => getOktaAccessToken()
    })
    .build();

// The Okta authentication extension automatically:
// 1. Extracts token from query string for SignalR
// 2. Validates token against Okta
// 3. Populates User claims in hub context
```

Server-side hub with Okta authentication:

```csharp
[Authorize] // Requires valid Okta token
public class NotificationHub : BaseNotificationHub
{
    public override async Task OnConnectedAsync()
    {
        // Get Okta user ID
        var userId = Context.User?.FindFirst("sub")?.Value;
        
        // Get scopes
        var scopes = Context.User?.FindFirst("scp")?.Value;
        
        _logger.LogInformation("Okta user {UserId} connected with scopes: {Scopes}", 
            userId, scopes);
        
        await base.OnConnectedAsync();
    }

    [Authorize(Policy = "admin")] // Requires 'admin' scope
    public async Task BroadcastSystemMessage(string message)
    {
        // Only users with 'admin' scope can call this
        await Clients.All.SendAsync("ReceiveSystemMessage", message);
    }
}
```

### Custom Authorization Policies

Combine multiple scopes or add custom requirements:

```csharp
using Microsoft.AspNetCore.Authorization;

builder.Services.AddAuthorization(options =>
{
    // Require multiple scopes
    options.AddPolicy("WriteAndDelete", policy =>
    {
        policy.RequireAuthenticatedUser();
        policy.RequireAssertion(context =>
        {
            var scopes = context.User.FindFirst("scp")?.Value?.Split(' ') ?? Array.Empty<string>();
            return scopes.Contains("write") && scopes.Contains("delete");
        });
    });
    
    // Require specific group
    options.AddPolicy("AdminGroup", policy =>
    {
        policy.RequireClaim("groups", "Administrators");
    });
    
    // Custom requirement
    options.AddPolicy("SeniorAdmin", policy =>
    {
        policy.RequireAssertion(context =>
        {
            var scopes = context.User.FindFirst("scp")?.Value?.Split(' ') ?? Array.Empty<string>();
            var groups = context.User.FindAll("groups").Select(c => c.Value);
            
            return scopes.Contains("admin") && groups.Contains("Administrators");
        });
    });
});

// Use in controllers
[Authorize(Policy = "WriteAndDelete")]
[HttpPut]
public async Task<IActionResult> UpdateAndArchive() { ... }
```

### Declare Okta Bearer Security in the OpenAPI Document (`SharedFoundation.ContractGate`)

`AddSharedFoundationOktaSecurity()` (in the companion `SharedFoundation.ContractGate` development extension package) makes a service's OpenAPI document state what the service enforces:

```csharp
builder.Services.AddSwaggerGen(options => options.AddSharedFoundationOktaSecurity());
```

- Declares the `Bearer` scheme (`OktaBearerOpenApiExtensions.SchemeName`) as HTTP bearer with JWT format under `components.securitySchemes`.
- Requires it at the document root (`security: [{"Bearer": []}]`).
- Marks every operation that ASP.NET Core serves without authentication (`[AllowAnonymous]`, or no `[Authorize]` at all) with `security: [{}]`.
  This matches `AddOktaAuthenticationAndAuthorization()`, which sets no fallback authorization policy.

It lives in `SharedFoundation.ContractGate` (3.0.2); production `Shared.Foundation` does not reference Swashbuckle or Microsoft.OpenApi.

### Okta Configuration Options

```json
{
  "Okta": {
    // Required: Your Okta authorization server URL
    "Issuer": "https://your-domain.okta.com/oauth2/default",
    
    // Required: Your API identifier in Okta
    "Audience": "api://default",
    
    // Optional: Claim type mappings (defaults shown)
    "ClaimTypes": {
      "Scope": "scp",      // Scope claim name in token
      "Name": "name",      // Name claim for NameClaimType
      "Role": "groups"     // Role claim for RoleClaimType
    },
    
    // Required: Scopes that create authorization policies
    "Scopes": {
      "read": "Read access",
      "write": "Write access",
      "delete": "Delete access",
      "admin": "Administrative access"
    },
    
    // Optional: Require HTTPS for metadata (default: true)
    "RequireHttpsMetadata": true,
    
    // Optional: Clock skew tolerance in minutes (default: 5)
    "ClockSkewMinutes": 5
  }
}
```

---

## Using CORS Configuration

### Overview

CORS (Cross-Origin Resource Sharing) is essential for:
- SignalR WebSocket connections from web browsers
- API calls from different domains
- Mobile and SPA applications

Shared.Foundation provides two CORS configuration methods:
1. **Dynamic CORS**: Environment-based configuration with wildcard support
2. **Allow All CORS**: Development/testing only (NOT for production)

### Configure CORS in appsettings.json

```json
{
  "CorsSettings": {
    "AllowedOrigins": [
      "http://localhost:3000",
      "http://localhost:4200",
      "https://yourdomain.com",
      "https://app.yourdomain.com"
    ],
    "AllowCredentials": true,
    "AllowedMethods": ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    "AllowedHeaders": ["*"],
    "ExposedHeaders": ["Content-Disposition", "X-Total-Count"],
    "PreflightMaxAgeSeconds": 3600
  }
}
```

### Register Dynamic CORS

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Add dynamic CORS (environment-aware)
builder.Services.AddDynamicCors(
    builder.Configuration, 
    policyName: "AppCorsPolicy");

var app = builder.Build();

// Use CORS middleware (BEFORE routing, authentication, authorization)
app.UseCors("AppCorsPolicy");

app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

// Map endpoints and hubs
app.MapControllers();
app.MapHub<NotificationHub>("/hubs/notifications");

app.Run();
```

### Register Allow All CORS (Development Only)

```csharp
var builder = WebApplication.CreateBuilder(args);

if (builder.Environment.IsDevelopment())
{
    // Allow all origins (DEVELOPMENT ONLY!)
    builder.Services.AddAllowAllCors("DevCorsPolicy");
}
else
{
    // Use restricted CORS in production
    builder.Services.AddDynamicCors(builder.Configuration, "AppCorsPolicy");
}

var app = builder.Build();

var corsPolicy = builder.Environment.IsDevelopment() ? "DevCorsPolicy" : "AppCorsPolicy";
app.UseCors(corsPolicy);

app.Run();
```

### Environment-Specific CORS Behavior

The `AddDynamicCors` method automatically adjusts based on environment:

**Development:**
- Supports wildcard origins (e.g., `http://*.localhost:3000`)
- Allows any origin if `AllowedOrigins` is empty or contains `*`
- Enables detailed error messages

**Production:**
- Strict origin validation (no wildcards)
- Requires explicit `AllowedOrigins` list
- Throws exception if configuration is missing

### CORS for SignalR (Critical)

SignalR **requires** `AllowCredentials = true`:

```json
{
  "CorsSettings": {
    "AllowedOrigins": ["http://localhost:3000"],
    "AllowCredentials": true  // REQUIRED for SignalR!
  }
}
```

Client-side SignalR with CORS:

```typescript
const connection = new signalR.HubConnectionBuilder()
    .withUrl('https://api.yourdomain.com/hubs/notifications', {
        accessTokenFactory: () => getAccessToken()
    })
    .withAutomaticReconnect()
    .build();

// Browser will automatically include credentials
// Server MUST have AllowCredentials: true
```

### Apply CORS to Specific Endpoints

```csharp
// Apply to all controllers
app.MapControllers().RequireCors("AppCorsPolicy");

// Apply to specific hub
app.MapHub<NotificationHub>("/hubs/notifications")
   .RequireCors("AppCorsPolicy");

// Apply to minimal API endpoint
app.MapGet("/api/public", () => "Hello")
   .RequireCors("AppCorsPolicy");
```

### Custom CORS Policy

For advanced scenarios:

```csharp
builder.Services.AddCors(options =>
{
    options.AddPolicy("CustomPolicy", policy =>
    {
        policy.WithOrigins("https://trusted-domain.com")
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials()
              .SetPreflightMaxAge(TimeSpan.FromHours(1))
              .WithExposedHeaders("X-Custom-Header");
    });
    
    options.AddPolicy("PublicApiPolicy", policy =>
    {
        policy.AllowAnyOrigin()  // No credentials allowed
              .WithMethods("GET", "POST")
              .AllowAnyHeader();
    });
});
```

### CORS Troubleshooting

**Common Issues:**

1. **"No 'Access-Control-Allow-Origin' header"**
   - Ensure `app.UseCors()` is called BEFORE `app.UseRouting()`
   - Verify origin is in `AllowedOrigins` list

2. **SignalR connection fails with CORS error**
   - Set `AllowCredentials: true` in configuration
   - Ensure CORS policy is applied to hub endpoint

3. **Preflight OPTIONS request fails**
   - Add `"OPTIONS"` to `AllowedMethods`
   - Check `PreflightMaxAgeSeconds` is set

4. **Wildcard not working in production**
   - Wildcards only work in Development environment
   - Use explicit origins in Production

### CORS Best Practices

1. **Never use `AllowAll` in production**
2. **Always specify exact origins in production**
3. **Use `AllowCredentials` only when necessary (required for SignalR)**
4. **Set `PreflightMaxAge` to reduce OPTIONS requests**
5. **Expose only necessary headers**
6. **Apply CORS before authentication/authorization middleware**

---

## Using MediatR & CQRS Pattern

MediatR provides in-process messaging for implementing the CQRS (Command Query Responsibility Segregation) pattern. The library includes base interfaces for commands and queries, plus powerful pipeline behaviors for cross-cutting concerns.

### 1. Register MediatR with Behaviors

#### In Program.cs or Startup.cs:

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Choose one registration: defaults include all five behaviors
builder.Services.AddSharedFoundation(builder.Configuration, typeof(ApplicationAssemblyMarker).Assembly);

// Or customize which behaviors to include
builder.Services.AddSharedFoundation(
    builder.Configuration,
    options => options.IncludeCachingBehavior = false,
    typeof(ApplicationAssemblyMarker).Assembly);

// Or disable shared behaviors while retaining unified mapping and licensing
builder.Services.AddSharedFoundation(builder.Configuration, options =>
{
    options.IncludeLoggingBehavior = false;
    options.IncludeCachingBehavior = false;
    options.IncludeValidationBehavior = false;
    options.IncludeIdempotencyBehavior = false;
    options.IncludeTransactionBehavior = false;
}, typeof(ApplicationAssemblyMarker).Assembly);

var app = builder.Build();
```

### 2. Creating Commands

Commands represent **write operations** that change system state.

#### A. Command without return value (void):

**Use Case:** Delete, update operations where you don't need a return value

```csharp
using Shared.Foundation.Application.Interfaces.CQRS;

// Command
public class DeleteUserCommand : ICommand
{
    public Guid UserId { get; set; }
}

// Handler
public class DeleteUserCommandHandler : ICommandHandler<DeleteUserCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<DeleteUserCommandHandler> _logger;

    public DeleteUserCommandHandler(IUnitOfWork unitOfWork, ILogger<DeleteUserCommandHandler> logger)
    {
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<Unit> Handle(DeleteUserCommand request, CancellationToken cancellationToken)
    {
        var user = await _unitOfWork.Repository<User>().GetByIdAsync(request.UserId, cancellationToken);
        
        if (user == null)
            throw new NotFoundException($"User {request.UserId} not found");

        await _unitOfWork.Repository<User>().DeleteAsync(user, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("User {UserId} deleted successfully", request.UserId);

        return Unit.Value;
    }
}
```

#### B. Command with return value:

**Use Case:** Create operations where you need the generated ID

```csharp
// Command
public class CreateProductCommand : ICommand<Guid>
{
    public required string Name { get; set; }
    public required string Description { get; set; }
    public decimal Price { get; set; }
    public int StockQuantity { get; set; }
}

// Handler
public class CreateProductCommandHandler : ICommandHandler<CreateProductCommand, Guid>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<CreateProductCommandHandler> _logger;

    public CreateProductCommandHandler(IUnitOfWork unitOfWork, ILogger<CreateProductCommandHandler> logger)
    {
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<Guid> Handle(CreateProductCommand request, CancellationToken cancellationToken)
    {
        // TransactionBehavior automatically wraps this in a transaction
        var product = new Product
        {
            Name = request.Name,
            Description = request.Description,
            Price = request.Price,
            StockQuantity = request.StockQuantity,
            CreatedAt = DateTime.UtcNow
        };

        await _unitOfWork.Repository<Product>().AddAsync(product, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Product {ProductName} created with ID {ProductId}", product.Name, product.Id);

        return product.Id;
    }
}
```

#### C. Update Command Example:

**Use Case:** Update existing entity with partial or full data

```csharp
// Command
public class UpdateProductCommand : ICommand
{
    public Guid ProductId { get; set; }
    public string? Name { get; set; }
    public string? Description { get; set; }
    public decimal? Price { get; set; }
    public int? StockQuantity { get; set; }
}

// Handler
public class UpdateProductCommandHandler : ICommandHandler<UpdateProductCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICacheService _cacheService;
    private readonly ILogger<UpdateProductCommandHandler> _logger;

    public UpdateProductCommandHandler(
        IUnitOfWork unitOfWork,
        ICacheService cacheService,
        ILogger<UpdateProductCommandHandler> logger)
    {
        _unitOfWork = unitOfWork;
        _cacheService = cacheService;
        _logger = logger;
    }

    public async Task<Unit> Handle(UpdateProductCommand request, CancellationToken cancellationToken)
    {
        var product = await _unitOfWork.Repository<Product>()
            .GetByIdAsync(request.ProductId, cancellationToken);

        if (product == null)
            throw new NotFoundException($"Product {request.ProductId} not found");

        // Update only provided fields
        if (request.Name != null) product.Name = request.Name;
        if (request.Description != null) product.Description = request.Description;
        if (request.Price.HasValue) product.Price = request.Price.Value;
        if (request.StockQuantity.HasValue) product.StockQuantity = request.StockQuantity.Value;

        product.ModifiedAt = DateTime.UtcNow;

        await _unitOfWork.Repository<Product>().UpdateAsync(product, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // Invalidate cache
        await _cacheService.RemoveAsync($"product:{product.Id}");
        await _cacheService.RemoveByPatternAsync("products:*");

        _logger.LogInformation("Product {ProductId} updated successfully", product.Id);

        return Unit.Value;
    }
}
```

#### D. Bulk Operation Command:

**Use Case:** Process multiple entities in a single transaction

```csharp
// Command
public class BulkCreateOrdersCommand : ICommand<List<Guid>>
{
    public required List<CreateOrderDto> Orders { get; set; }
}

public class CreateOrderDto
{
    public Guid CustomerId { get; set; }
    public List<OrderItemDto> Items { get; set; } = new();
}

public class OrderItemDto
{
    public Guid ProductId { get; set; }
    public int Quantity { get; set; }
}

// Handler
public class BulkCreateOrdersCommandHandler : ICommandHandler<BulkCreateOrdersCommand, List<Guid>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<BulkCreateOrdersCommandHandler> _logger;

    public BulkCreateOrdersCommandHandler(
        IUnitOfWork unitOfWork,
        ILogger<BulkCreateOrdersCommandHandler> logger)
    {
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<List<Guid>> Handle(BulkCreateOrdersCommand request, CancellationToken cancellationToken)
    {
        var orderIds = new List<Guid>();

        foreach (var orderDto in request.Orders)
        {
            var order = new Order
            {
                CustomerId = orderDto.CustomerId,
                OrderDate = DateTime.UtcNow,
                Status = OrderStatus.Pending
            };

            foreach (var itemDto in orderDto.Items)
            {
                order.Items.Add(new OrderItem
                {
                    ProductId = itemDto.ProductId,
                    Quantity = itemDto.Quantity
                });
            }

            await _unitOfWork.Repository<Order>().AddAsync(order, cancellationToken);
            orderIds.Add(order.Id);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Bulk created {Count} orders", orderIds.Count);

        return orderIds;
    }
}
```

### 3. Creating Queries

Queries represent **read operations** that don't modify system state.

#### A. Simple query by ID:

**Use Case:** Get single entity by primary key

```csharp
// Query
public class GetProductByIdQuery : IQuery<ProductDto>
{
    public Guid ProductId { get; set; }
}

// DTO
public class ProductDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public int StockQuantity { get; set; }
    public DateTime CreatedAt { get; set; }
}

// Handler
public class GetProductByIdQueryHandler : IQueryHandler<GetProductByIdQuery, ProductDto>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public GetProductByIdQueryHandler(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<ProductDto> Handle(GetProductByIdQuery request, CancellationToken cancellationToken)
    {
        var product = await _unitOfWork.Repository<Product>()
            .GetByIdAsync(request.ProductId, cancellationToken);

        if (product == null)
            throw new NotFoundException($"Product {request.ProductId} not found");

        return _mapper.Map<ProductDto>(product);
    }
}
```

#### B. Query with caching (Recommended for frequently accessed data):

**Use Case:** Cache expensive queries to improve performance

```csharp
    public int StockQuantity { get; set; }
}

public class CreateProductCommandHandler : ICommandHandler<CreateProductCommand, Guid>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<CreateProductCommandHandler> _logger;

    public CreateProductCommandHandler(IUnitOfWork unitOfWork, ILogger<CreateProductCommandHandler> logger)
    {
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<Guid> Handle(CreateProductCommand request, CancellationToken cancellationToken)
    {
        // TransactionBehavior automatically wraps this in a transaction
        var product = new Product
        {
            Name = request.Name,
            Description = request.Description,
            Price = request.Price,
            StockQuantity = request.StockQuantity,
            CreatedAt = DateTime.UtcNow
        };

        await _unitOfWork.Repository<Product>().AddAsync(product, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Product {ProductName} created with ID {ProductId}", product.Name, product.Id);

        return product.Id;
    }
}
```

### 3. Creating Queries

Queries represent **read operations** that don't modify system state.

#### Simple query:

```csharp
public class GetProductByIdQuery : IQuery<ProductDto>
{
    public Guid ProductId { get; set; }
}

public class GetProductByIdQueryHandler : IQueryHandler<GetProductByIdQuery, ProductDto>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public GetProductByIdQueryHandler(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<ProductDto> Handle(GetProductByIdQuery request, CancellationToken cancellationToken)
    {
        var product = await _unitOfWork.Repository<Product>()
            .GetByIdAsync(request.ProductId, cancellationToken);

        if (product == null)
            throw new NotFoundException($"Product {request.ProductId} not found");

        return _mapper.Map<ProductDto>(product);
    }
}
```

#### B. Query with caching (Recommended for frequently accessed data):

**Use Case:** Cache expensive queries to improve performance

```csharp
using Shared.Foundation.Application.Behaviors;

// Query with caching
public class GetAllProductsQuery : IQuery<List<ProductDto>>, ICacheableQuery
{
    public string Category { get; set; } = string.Empty;
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;

    // Cache key based on query parameters
    public string CacheKey => $"products:category:{Category}:page:{PageNumber}:size:{PageSize}";
    
    // Cache for 15 minutes
    public TimeSpan? CacheExpiration => TimeSpan.FromMinutes(15);
}

// Handler
public class GetAllProductsQueryHandler : IQueryHandler<GetAllProductsQuery, List<ProductDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public GetAllProductsQueryHandler(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<List<ProductDto>> Handle(GetAllProductsQuery request, CancellationToken cancellationToken)
    {
        // CachingBehavior checks cache first
        // If found, returns cached result without executing this handler
        // If not found, executes this handler and caches the result

        var query = _unitOfWork.Repository<Product>().GetQueryable();

        if (!string.IsNullOrEmpty(request.Category))
            query = query.Where(p => p.Category == request.Category);

        var products = await query
            .Skip((request.PageNumber - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync(cancellationToken);

        return _mapper.Map<List<ProductDto>>(products);
    }
}
```

#### C. Query with complex filtering and pagination:

**Use Case:** List with multiple filters, sorting, and pagination

```csharp
// Query
public class SearchProductsQuery : IQuery<PagedResult<ProductDto>>
{
    public string? SearchTerm { get; set; }
    public string? Category { get; set; }
    public decimal? MinPrice { get; set; }
    public decimal? MaxPrice { get; set; }
    public bool? InStock { get; set; }
    public string SortBy { get; set; } = "Name";
    public bool SortDescending { get; set; } = false;
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

// Handler
public class SearchProductsQueryHandler : IQueryHandler<SearchProductsQuery, PagedResult<ProductDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public SearchProductsQueryHandler(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<PagedResult<ProductDto>> Handle(SearchProductsQuery request, CancellationToken cancellationToken)
    {
        var query = _unitOfWork.Repository<Product>().GetQueryable();

        // Apply filters
        if (!string.IsNullOrEmpty(request.SearchTerm))
        {
            query = query.Where(p => 
                p.Name.Contains(request.SearchTerm) || 
                p.Description.Contains(request.SearchTerm));
        }

        if (!string.IsNullOrEmpty(request.Category))
            query = query.Where(p => p.Category == request.Category);

        if (request.MinPrice.HasValue)
            query = query.Where(p => p.Price >= request.MinPrice.Value);

        if (request.MaxPrice.HasValue)
            query = query.Where(p => p.Price <= request.MaxPrice.Value);

        if (request.InStock.HasValue && request.InStock.Value)
            query = query.Where(p => p.StockQuantity > 0);

        // Get total count before pagination
        var totalCount = await query.CountAsync(cancellationToken);

        // Apply sorting
        query = request.SortBy.ToLower() switch
        {
            "name" => request.SortDescending ? query.OrderByDescending(p => p.Name) : query.OrderBy(p => p.Name),
            "price" => request.SortDescending ? query.OrderByDescending(p => p.Price) : query.OrderBy(p => p.Price),
            "createdat" => request.SortDescending ? query.OrderByDescending(p => p.CreatedAt) : query.OrderBy(p => p.CreatedAt),
            _ => query.OrderBy(p => p.Name)
        };

        // Apply pagination
        var products = await query
            .Skip((request.PageNumber - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync(cancellationToken);

        var productDtos = _mapper.Map<List<ProductDto>>(products);

        return new PagedResult<ProductDto>
        {
            Items = productDtos,
            TotalCount = totalCount,
            PageNumber = request.PageNumber,
            PageSize = request.PageSize
        };
    }
}
```

#### D. Query with aggregations and statistics:

**Use Case:** Dashboard queries with computed values

```csharp
// Query
public class GetProductStatisticsQuery : IQuery<ProductStatisticsDto>, ICacheableQuery
{
    public string? Category { get; set; }

    public string CacheKey => $"product-stats:category:{Category ?? "all"}";
    public TimeSpan? CacheExpiration => TimeSpan.FromMinutes(30);
}

// DTO
public class ProductStatisticsDto
{
    public int TotalProducts { get; set; }
    public int ProductsInStock { get; set; }
    public int ProductsOutOfStock { get; set; }
    public decimal AveragePrice { get; set; }
    public decimal TotalInventoryValue { get; set; }
    public string? MostExpensiveProduct { get; set; }
    public string? LeastExpensiveProduct { get; set; }
}

// Handler
public class GetProductStatisticsQueryHandler : IQueryHandler<GetProductStatisticsQuery, ProductStatisticsDto>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetProductStatisticsQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<ProductStatisticsDto> Handle(GetProductStatisticsQuery request, CancellationToken cancellationToken)
    {
        var query = _unitOfWork.Repository<Product>().GetQueryable();

        if (!string.IsNullOrEmpty(request.Category))
            query = query.Where(p => p.Category == request.Category);

        var products = await query.ToListAsync(cancellationToken);

        var mostExpensive = products.OrderByDescending(p => p.Price).FirstOrDefault();
        var leastExpensive = products.OrderBy(p => p.Price).FirstOrDefault();

        return new ProductStatisticsDto
        {
            TotalProducts = products.Count,
            ProductsInStock = products.Count(p => p.StockQuantity > 0),
            ProductsOutOfStock = products.Count(p => p.StockQuantity == 0),
            AveragePrice = products.Any() ? products.Average(p => p.Price) : 0,
            TotalInventoryValue = products.Sum(p => p.Price * p.StockQuantity),
            MostExpensiveProduct = mostExpensive?.Name,
            LeastExpensiveProduct = leastExpensive?.Name
        };
    }
}
```

#### E. Query with related entities (Include):

**Use Case:** Get entity with its navigation properties

```csharp
// Query
public class GetOrderDetailsQuery : IQuery<OrderDetailsDto>
{
    public Guid OrderId { get; set; }
}

// DTOs
public class OrderDetailsDto
{
    public Guid Id { get; set; }
    public DateTime OrderDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public CustomerDto Customer { get; set; } = new();
    public List<OrderItemDto> Items { get; set; } = new();
    public decimal TotalAmount { get; set; }
}

public class CustomerDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
}

public class OrderItemDetailsDto
{
    public Guid ProductId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal SubTotal { get; set; }
}

// Handler
public class GetOrderDetailsQueryHandler : IQueryHandler<GetOrderDetailsQuery, OrderDetailsDto>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public GetOrderDetailsQueryHandler(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<OrderDetailsDto> Handle(GetOrderDetailsQuery request, CancellationToken cancellationToken)
    {
        var order = await _unitOfWork.Repository<Order>()
            .GetQueryable()
            .Include(o => o.Customer)
            .Include(o => o.Items)
                .ThenInclude(i => i.Product)
            .FirstOrDefaultAsync(o => o.Id == request.OrderId, cancellationToken);

        if (order == null)
            throw new NotFoundException($"Order {request.OrderId} not found");

        var orderDto = _mapper.Map<OrderDetailsDto>(order);
        orderDto.TotalAmount = order.Items.Sum(i => i.Quantity * i.UnitPrice);

        return orderDto;
    }
}
```

### 4. Using Commands and Queries

#### In Controllers:

```csharp
[ApiController]
[Route("api/[controller]")]
public class ProductsController : ControllerBase
{
    private readonly IMediator _mediator;

    public ProductsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpPost]
    public async Task<ActionResult<Guid>> CreateProduct(CreateProductCommand command)
    {
        var productId = await _mediator.Send(command);
        return CreatedAtAction(nameof(GetProduct), new { id = productId }, productId);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ProductDto>> GetProduct(Guid id)
    {
        var query = new GetProductByIdQuery { ProductId = id };
        var product = await _mediator.Send(query);
        return Ok(product);
    }

    [HttpGet]
    public async Task<ActionResult<List<ProductDto>>> GetProducts([FromQuery] GetAllProductsQuery query)
    {
        var products = await _mediator.Send(query);
        return Ok(products);
    }

    [HttpDelete("{id}")]
    public async Task<ActionResult> DeleteProduct(Guid id)
    {
        await _mediator.Send(new DeleteUserCommand { UserId = id });
        return NoContent();
    }
}
```

#### In Services or Handlers:

```csharp
public class OrderService
{
    private readonly IMediator _mediator;
    private readonly ILogger<OrderService> _logger;

    public OrderService(IMediator mediator, ILogger<OrderService> logger)
    {
        _mediator = mediator;
        _logger = logger;
    }

    public async Task<Guid> ProcessOrder(OrderRequest request, CancellationToken cancellationToken)
    {
        // Execute commands and queries
        var product = await _mediator.Send(
            new GetProductByIdQuery { ProductId = request.ProductId }, 
            cancellationToken);

        if (product.StockQuantity < request.Quantity)
            throw new InvalidOperationException("Insufficient stock");

        var orderId = await _mediator.Send(
            new CreateOrderCommand
            {
                ProductId = request.ProductId,
                Quantity = request.Quantity,
                CustomerId = request.CustomerId
            },
            cancellationToken);

        _logger.LogInformation("Order {OrderId} processed successfully", orderId);

        return orderId;
    }
}
```

#### In Services or Handlers (Command Orchestration):

**Use Case:** Complex workflows that execute multiple commands/queries

```csharp
public class OrderService
{
    private readonly IMediator _mediator;
    private readonly ILogger<OrderService> _logger;

    public OrderService(IMediator mediator, ILogger<OrderService> logger)
    {
        _mediator = mediator;
        _logger = logger;
    }

    public async Task<Guid> ProcessOrder(OrderRequest request, CancellationToken cancellationToken)
    {
        // Step 1: Validate product availability
        var product = await _mediator.Send(
            new GetProductByIdQuery { ProductId = request.ProductId }, 
            cancellationToken);

        if (product.StockQuantity < request.Quantity)
            throw new InvalidOperationException("Insufficient stock");

        // Step 2: Create the order
        var orderId = await _mediator.Send(
            new CreateOrderCommand
            {
                ProductId = request.ProductId,
                Quantity = request.Quantity,
                CustomerId = request.CustomerId
            },
            cancellationToken);

        // Step 3: Update inventory
        await _mediator.Send(
            new UpdateProductStockCommand
            {
                ProductId = request.ProductId,
                QuantityChange = -request.Quantity
            },
            cancellationToken);

        _logger.LogInformation("Order {OrderId} processed successfully", orderId);

        return orderId;
    }
}
```

#### With SignalR (Real-time notifications):

**Use Case:** Notify connected clients after command execution

```csharp
public class CreateOrderCommandHandler : ICommandHandler<CreateOrderCommand, Guid>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IHubContext<BaseNotificationHub> _hubContext;
    private readonly ILogger<CreateOrderCommandHandler> _logger;

    public CreateOrderCommandHandler(
        IUnitOfWork unitOfWork,
        IHubContext<BaseNotificationHub> hubContext,
        ILogger<CreateOrderCommandHandler> logger)
    {
        _unitOfWork = unitOfWork;
        _hubContext = hubContext;
        _logger = logger;
    }

    public async Task<Guid> Handle(CreateOrderCommand request, CancellationToken cancellationToken)
    {
        var order = new Order
        {
            CustomerId = request.CustomerId,
            ProductId = request.ProductId,
            Quantity = request.Quantity,
            OrderDate = DateTime.UtcNow,
            Status = OrderStatus.Pending
        };

        await _unitOfWork.Repository<Order>().AddAsync(order, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // Send real-time notification to customer
        await _hubContext.Clients.User(request.CustomerId.ToString())
            .SendAsync("OrderCreated", new
            {
                OrderId = order.Id,
                Message = "Your order has been created successfully",
                Timestamp = DateTime.UtcNow
            }, cancellationToken);

        // Notify admin group
        await _hubContext.Clients.Group("Admins")
            .SendAsync("NewOrderReceived", new
            {
                OrderId = order.Id,
                CustomerId = request.CustomerId
            }, cancellationToken);

        _logger.LogInformation("Order {OrderId} created and notifications sent", order.Id);

        return order.Id;
    }
}
```

#### Microservices Integration (HTTP calls):

**Use Case:** Command that calls external microservices

```csharp
public class ProcessPaymentCommand : ICommand<PaymentResult>
{
    public Guid OrderId { get; set; }
    public decimal Amount { get; set; }
    public string PaymentMethod { get; set; } = string.Empty;
    public string CardToken { get; set; } = string.Empty;
}

public class PaymentResult
{
    public bool Success { get; set; }
    public string TransactionId { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}

public class ProcessPaymentCommandHandler : ICommandHandler<ProcessPaymentCommand, PaymentResult>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<ProcessPaymentCommandHandler> _logger;

    public ProcessPaymentCommandHandler(
        IUnitOfWork unitOfWork,
        IHttpClientFactory httpClientFactory,
        ILogger<ProcessPaymentCommandHandler> logger)
    {
        _unitOfWork = unitOfWork;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public async Task<PaymentResult> Handle(ProcessPaymentCommand request, CancellationToken cancellationToken)
    {
        // Call external payment microservice
        var httpClient = _httpClientFactory.CreateClient("PaymentService");
        
        var paymentRequest = new
        {
            OrderId = request.OrderId,
            Amount = request.Amount,
            PaymentMethod = request.PaymentMethod,
            CardToken = request.CardToken
        };

        var response = await httpClient.PostAsJsonAsync("/api/payments", paymentRequest, cancellationToken);
        
        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("Payment processing failed for order {OrderId}", request.OrderId);
            return new PaymentResult
            {
                Success = false,
                Message = "Payment processing failed"
            };
        }

        var paymentResponse = await response.Content.ReadFromJsonAsync<PaymentResult>(cancellationToken);

        // Update order with payment info
        var order = await _unitOfWork.Repository<Order>()
            .GetByIdAsync(request.OrderId, cancellationToken);

        if (order != null && paymentResponse!.Success)
        {
            order.Status = OrderStatus.Paid;
            order.PaymentTransactionId = paymentResponse.TransactionId;
            order.PaidAt = DateTime.UtcNow;

            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        _logger.LogInformation("Payment processed for order {OrderId}: {Success}", request.OrderId, paymentResponse.Success);

        return paymentResponse;
    }
}
```

### 5. Pipeline Behaviors

#### Transaction Behavior

Automatically wraps **commands** in database transactions. Commits on success, rolls back on exception.

```csharp
// This command is automatically wrapped in a transaction
public class UpdateProductStockCommand : ICommand
{
    public Guid ProductId { get; set; }
    public int QuantityChange { get; set; }
}

public class UpdateProductStockCommandHandler : ICommandHandler<UpdateProductStockCommand>
{
    private readonly IUnitOfWork _unitOfWork;

    public async Task<Unit> Handle(UpdateProductStockCommand request, CancellationToken cancellationToken)
    {
        // Everything here is in a transaction
        var product = await _unitOfWork.Repository<Product>()
            .GetByIdAsync(request.ProductId, cancellationToken);

        product.StockQuantity += request.QuantityChange;

        // Log stock change
        await _unitOfWork.Repository<StockLog>().AddAsync(new StockLog
        {
            ProductId = request.ProductId,
            QuantityChange = request.QuantityChange,
            Timestamp = DateTime.UtcNow
        }, cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // Transaction commits here automatically
        // If any exception occurs, transaction rolls back
        return Unit.Value;
    }
}
```

**Opting out for a specific command (ISkipTransaction):**

```csharp
// This command will NOT be wrapped in TransactionBehavior because it implements ISkipTransaction
public class TriggerExternalWebhookCommand : ICommand, ISkipTransaction
{
    public Guid EventId { get; set; }
    public Uri Callback { get; set; } = null!;
}

public class TriggerExternalWebhookCommandHandler : ICommandHandler<TriggerExternalWebhookCommand>
{
    private readonly IHttpClientFactory _httpClientFactory;

    public TriggerExternalWebhookCommandHandler(IHttpClientFactory httpClientFactory)
    {
        _httpClientFactory = httpClientFactory;
    }

    public async Task Handle(TriggerExternalWebhookCommand request, CancellationToken cancellationToken)
    {
        var client = _httpClientFactory.CreateClient("webhooks");
        var payload = new { request.EventId, Timestamp = DateTime.UtcNow };
        await client.PostAsJsonAsync(request.Callback, payload, cancellationToken);
        // No transaction is started; ideal for external-only, idempotent operations
    }
}
```

#### Validation Behavior

Automatically validates requests using FluentValidation validators.

**First, install FluentValidation:**

```bash
dotnet add package FluentValidation
dotnet add package FluentValidation.DependencyInjectionExtensions
```

**Create validators:**

```csharp
using FluentValidation;

public class CreateProductCommandValidator : AbstractValidator<CreateProductCommand>
{
    public CreateProductCommandValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Product name is required")
            .MaximumLength(100).WithMessage("Product name must not exceed 100 characters");

        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("Description is required")
            .MaximumLength(500);

        RuleFor(x => x.Price)
            .GreaterThan(0).WithMessage("Price must be greater than 0");

        RuleFor(x => x.StockQuantity)
            .GreaterThanOrEqualTo(0).WithMessage("Stock quantity cannot be negative");
    }
}
```

**Register validators in Program.cs:**

```csharp
using FluentValidation;

// Register FluentValidation validators
builder.Services.AddValidatorsFromAssemblyContaining<CreateProductCommandValidator>();

// Add MediatR with validation behavior
builder.Services.AddSharedFoundation(builder.Configuration, typeof(ApplicationAssemblyMarker).Assembly);
```

**Validation happens automatically:**

```csharp
// If validation fails, ValidationException is thrown with detailed errors
var command = new CreateProductCommand
{
    Name = "", // Invalid: empty name
    Price = -10, // Invalid: negative price
    StockQuantity = -5 // Invalid: negative stock
};

try
{
    await _mediator.Send(command);
}
catch (ValidationException ex)
{
    // Access validation errors
    foreach (var error in ex.Errors)
    {
        Console.WriteLine($"{error.PropertyName}: {error.ErrorMessage}");
    }
}
```

#### Logging Behavior

Automatically logs request execution time and any errors.

```csharp
// Logging output (automatic):
[12:34:56 INF] Handling CreateProductCommand
[12:34:56 INF] Handled CreateProductCommand in 145ms

// On error:
[12:34:56 ERR] Error handling CreateProductCommand after 45ms: Product name already exists
```

#### Caching Behavior

Automatically caches query results. See section 3 "Query with caching" above.

### 6. Custom Pipeline Behaviors

Create your own custom behaviors:

```csharp
using MediatR;

public class PerformanceBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse>
    where TRequest : notnull
{
    private readonly ILogger<PerformanceBehavior<TRequest, TResponse>> _logger;

    public PerformanceBehavior(ILogger<PerformanceBehavior<TRequest, TResponse>> logger)
    {
        _logger = logger;
    }

    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        var stopwatch = Stopwatch.StartNew();
        var response = await next();
        stopwatch.Stop();

        var requestName = typeof(TRequest).Name;
        
        if (stopwatch.ElapsedMilliseconds > 500)
        {
            _logger.LogWarning(
                "Long Running Request: {RequestName} took {ElapsedMilliseconds}ms",
                requestName,
                stopwatch.ElapsedMilliseconds);
        }

        return response;
    }
}

// Register this service-specific behavior before the shared pipeline
builder.Services.AddTransient(typeof(IPipelineBehavior<,>), typeof(PerformanceBehavior<,>));
builder.Services.AddSharedFoundation(builder.Configuration, typeof(ApplicationAssemblyMarker).Assembly);
```

### 7. Best Practices

#### ? Do:

- **Use commands for write operations** (Create, Update, Delete)
- **Use queries for read operations** (Get, List, Search)
- **Keep handlers focused** - one handler per command/query
- **Implement ICacheableQuery** for frequently accessed data
- **Use FluentValidation** for request validation
- **Leverage pipeline behaviors** for cross-cutting concerns
- **Return DTOs from queries**, not entities
- **Use CancellationToken** for all async operations
- **Implement ISkipTransaction only when a command must bypass the automatic transaction** (e.g., external-only calls)

#### ? Don't:

- **Don't modify state in queries** - queries should be read-only
- **Don't cache commands** - only cache queries
- **Don't put business logic in controllers** - use handlers
- **Don't create handlers with multiple responsibilities**
- **Don't forget to await mediator.Send()**
- **Don't manually manage transactions** - use TransactionBehavior
- **Don't return entities directly** - map to DTOs first

### 8. Pipeline Execution Order

When all behaviors are enabled:

1. **LoggingBehavior** - Logs request start
2. **CachingBehavior** - Checks cache (queries only)
3. **ValidationBehavior** - Validates request
4. **TransactionBehavior** - Begins transaction (commands only)
5. **Handler** - Executes business logic
6. **TransactionBehavior** - Commits or rolls back
7. **CachingBehavior** - Caches result (queries only)
8. **LoggingBehavior** - Logs completion/error

Commands that implement `ISkipTransaction` bypass TransactionBehavior while leaving all other behaviors intact.

### 9. Integration with Other Features

#### With Unit of Work:

```csharp
public class CreateOrderCommandHandler : ICommandHandler<CreateOrderCommand, Guid>
{
    private readonly IUnitOfWork _unitOfWork;

    public async Task<Guid> Handle(CreateOrderCommand request, CancellationToken cancellationToken)
    {
        // TransactionBehavior manages the transaction
        var order = new Order { /* ... */ };
        await _unitOfWork.Repository<Order>().AddAsync(order, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return order.Id;
    }
}
```

#### With SignalR:

```csharp
public class CreateOrderCommandHandler : ICommandHandler<CreateOrderCommand, Guid>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IHubContext<NotificationHub> _hubContext;

    public async Task<Guid> Handle(CreateOrderCommand request, CancellationToken cancellationToken)
    {
        var order = new Order { /* ... */ };
        await _unitOfWork.Repository<Order>().AddAsync(order, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // Send real-time notification
        await _hubContext.Clients.User(request.CustomerId.ToString())
            .SendAsync("OrderCreated", order.Id, cancellationToken);

        return order.Id;
    }
}
```

#### With Cache Invalidation:

```csharp
public class UpdateProductCommandHandler : ICommandHandler<UpdateProductCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICacheService _cacheService;

    public async Task<Unit> Handle(UpdateProductCommand request, CancellationToken cancellationToken)
    {
        var product = await _unitOfWork.Repository<Product>()
            .GetByIdAsync(request.ProductId, cancellationToken);

        product.Name = request.Name;
        product.Price = request.Price;

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // Invalidate cached queries
        await _cacheService.RemoveAsync($"product:{product.Id}");
        await _cacheService.RemoveByPatternAsync("products:*");

        return Unit.Value;
    }
}
```

---

## Using the Message Bus (MassTransit)

Shared.Foundation exposes an `IMessageBus` abstraction over MassTransit for publishing
integration events (fan-out) and sending commands (point-to-point) between microservices.
Consuming services depend on the contract, not on a specific broker package.

The supported transports are **AzureServiceBus** (for all deployed and local-emulator
environments) and **InMemory** (reserved for isolated unit/integration tests only).
Moving from local emulator to cloud Azure Service Bus requires only a configuration change.

### 1. Configuration (appsettings.json)

**Local development (Azure Service Bus Emulator connection string):**
```json
{
  "MessageBus": {
    "Transport": "AzureServiceBus",
    "ConnectionString": "Endpoint=sb://localhost;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=SAS_KEY_VALUE;UseDevelopmentEmulator=true;",
    "EndpointPrefix": "local"
  }
}
```

**Cloud Azure (managed identity — no connection string):**
```json
{
  "MessageBus": {
    "Transport": "AzureServiceBus",
    "FullyQualifiedNamespace": "your-namespace.servicebus.windows.net",
    "EndpointPrefix": "prod"
  }
}
```

**Isolated tests only:**
```json
{
  "MessageBus": {
    "Transport": "InMemory",
    "EndpointPrefix": ""
  }
}
```

### 2. Service Registration

```csharp
using Shared.Foundation.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Register the bus and your consumers; transport is driven entirely by configuration
builder.Services.AddMessageBus(builder.Configuration, bus =>
{
    bus.AddConsumer<PolicyCreatedConsumer>();
});
```

The `configure` callback is optional. Omit it for services that only publish and never consume:

```csharp
builder.Services.AddMessageBus(builder.Configuration);
```

### 3. Defining an Integration Event

Inherit from `IntegrationEvent` to get an auto-populated `EventId` and `OccurredOnUtc`:

```csharp
using Shared.Foundation.Infrastructure.Messaging;

public sealed record PolicyCreatedIntegrationEvent : IntegrationEvent
{
    public required Guid PolicyId { get; init; }
    public required string PolicyNumber { get; init; }
}
```

### 4. Publishing Events and Sending Commands

Inject `IMessageBus` (available via the global using) and publish or send:

```csharp
public sealed class CreatePolicyHandler(IMessageBus messageBus)
    : ICommandHandler<CreatePolicyCommand, Guid>
{
    public async Task<Guid> Handle(CreatePolicyCommand command, CancellationToken cancellationToken)
    {
        var policyId = Guid.NewGuid();

        // ... persist the policy ...

        await messageBus.PublishAsync(
            new PolicyCreatedIntegrationEvent
            {
                PolicyId = policyId,
                PolicyNumber = command.PolicyNumber
            },
            cancellationToken);

        return policyId;
    }
}
```

### 5. Consuming Events (Consuming Service)

Consumers are standard MassTransit `IConsumer<T>` implementations registered through the
configure callback in `AddMessageBus`:

```csharp
using MassTransit;

public sealed class PolicyCreatedConsumer(IApplicationLogger<PolicyCreatedConsumer> logger)
    : IConsumer<PolicyCreatedIntegrationEvent>
{
    public async Task Consume(ConsumeContext<PolicyCreatedIntegrationEvent> context)
    {
        logger.LogInformation(
            "Received policy created event {EventId} for policy {PolicyNumber}",
            null,
            context.Message.EventId,
            context.Message.PolicyNumber);

        // ... react to the event ...
        await Task.CompletedTask;
    }
}
```

---

## Using Dependency Graph Contracts

Shared.Foundation owns the versioned Service Bus and HTTP contracts used by
TAPS.DependencyGraph, TAPS.Pricing, TAPS.Assumptions, and TAPS.PricingAnalysis. All types live in
`Shared.Foundation.Application.Contracts.DependencyGraph`.

### Contract groups

#### Change notification events — published by TAPS.Pricing / TAPS.Assumptions / TAPS.PricingAnalysis after a successful save

| Type | Description |
|---|---|
| `DependencyNodeChangedV1` | Abstract base; carries `SourceNodeId`, `ChangeKind`, scope dictionary, `ChangedProperties`, correlation/causation/run/step ids, `CalculationId`, `StaleGeneration` |
| `PricingDependencyNodeChangedV1` | Concrete event published by TAPS.Pricing (entity name: `taps-pricing-dependency-node-changed-v1`) |
| `AssumptionsDependencyNodeChangedV1` | Concrete event published by TAPS.Assumptions (entity name: `taps-assumptions-dependency-node-changed-v1`) |
| `PricingAnalysisDependencyNodeChangedV1` | Concrete event published by TAPS.PricingAnalysis (entity name: `taps-pricinganalysis-dependency-node-changed-v1`) |

#### Recalculation command — sent point-to-point by TAPS.DependencyGraph to the owner service

| Type | Description |
|---|---|
| `RecalculateDependencyNodeV1` | Carries `RunId`, `StepId`, `CorrelationId`, `PrgPkgId`, `NodeId`, `CalculationId`, `StaleGeneration`, `Scope` |

#### Recalculation result events — published by the owner service after calculation

| Type | Description |
|---|---|
| `DependencyNodeRecalculationResultV1` | Abstract base; carries `RunId`, `StepId`, `CorrelationId`, `PrgPkgId`, `NodeId`, `StaleGeneration` |
| `DependencyNodePreparedForReviewV1` | Calculation produced review candidates (entity name: `taps-dependency-node-prepared-for-review-v1`) |
| `DependencyNodeRecalculatedV1` | Calculation fully committed (entity name: `taps-dependency-node-recalculated-v1`) |
| `DependencyNodeRecalculationFailedV1` | Failure; adds `ErrorCode`, `ErrorMessage`, `IsTransient` (entity name: `taps-dependency-node-recalculation-failed-v1`) |

#### HTTP calculation orchestration records — used for the input-fetch / result-write HTTP leg

| Type | Description |
|---|---|
| `DependencyCalculationContextV1` | Shared orchestration context embedded in all HTTP records |
| `DependencyCalculationInputRequestV1` | Request body for the input-fetch endpoint |
| `DependencyCalculationInputResponseV1` | Response from the input-fetch endpoint; carries `JsonElement Payload` |
| `DependencyCalculationResultWriteRequestV1` | Request body for the result-write endpoint; carries `JsonElement Result` |
| `DependencyCalculationPersistenceAckV1` | Response from the result-write endpoint; `Disposition` is `Committed`, `PreparedForReview`, `Rejected`, or `Conflict` |

### Example: Publishing a change notification from TAPS.Pricing

```csharp
using Shared.Foundation.Application.Contracts.DependencyGraph;

public sealed class SaveRatingSegmentHandler(IMessageBus messageBus)
    : ICommandHandler<SaveRatingSegmentCommand>
{
    public async Task Handle(SaveRatingSegmentCommand command, CancellationToken cancellationToken)
    {
        // ... persist the change ...

        await messageBus.PublishAsync(
            new PricingDependencyNodeChangedV1
            {
                SourceNodeId = "PricingConfiguration.RatingSegmentation",
                ChangeKind = DependencyNodeChangeKind.InputChanged,
                PrgId = command.PrgId,
                PrgPkgId = command.PrgPkgId,
                Scope = new Dictionary<string, string>
                {
                    ["prg_id"] = command.PrgId.ToString(),
                    ["rating_segment_def_id"] = command.RatingSegmentDefId.ToString()
                },
                ChangedProperties =
                [
                    new DependencyChangedPropertyV1("SegmentName", "rating_segment_nm")
                ],
                CorrelationId = command.CorrelationId
            },
            cancellationToken);
    }
}
```

### Example: Consuming the recalculation command in TAPS.Pricing

```csharp
using MassTransit;
using Shared.Foundation.Application.Contracts.DependencyGraph;

public sealed class RecalculateDependencyNodeConsumer(IMediator mediator)
    : IConsumer<RecalculateDependencyNodeV1>
{
    public async Task Consume(ConsumeContext<RecalculateDependencyNodeV1> context)
    {
        var msg = context.Message;
        await mediator.Send(new TriggerRecalculationCommand(
            msg.RunId, msg.StepId, msg.CorrelationId,
            msg.PrgPkgId, msg.NodeId, msg.CalculationId,
            msg.StaleGeneration, msg.Scope));
    }
}
```

Register the consumer in `Program.cs`:

```csharp
builder.Services.AddMessageBus(builder.Configuration, bus =>
{
    bus.AddConsumer<RecalculateDependencyNodeConsumer>();
});
```

### Example: Publishing a result event after calculation

```csharp
await messageBus.PublishAsync(
    new DependencyNodePreparedForReviewV1
    {
        RunId = command.RunId,
        StepId = command.StepId,
        CorrelationId = command.CorrelationId,
        PrgPkgId = command.PrgPkgId,
        NodeId = command.NodeId,
        StaleGeneration = command.StaleGeneration,
        ReviewReason = "Candidates generated — awaiting user selection"
    },
    cancellationToken);
```

---

## Using Script Execution Abstractions

Shared.Foundation owns the scripting abstraction: `IScriptExecutor`, `ScriptExecutionRequest`, `ScriptExecutionResult`, `ScriptExecutionStatus`, script exceptions, optional cataloging, no-op execution, and DI helpers. It does not own runtime hosting. Python microservices own Python.NET/CPython setup, virtual environment paths, package dependencies, sandboxing, timeout enforcement, process isolation, and security.

Use `AddNoOpScriptExecutor()` for tests, placeholder services, or services that want architectural consistency without executing anything. For real execution workflows, combine your service-owned implementation with MediatR/CQRS, logging, and the global exception middleware already provided by Shared.Foundation.

### Example: Python microservice implementing Shared.Foundation scripting abstraction

```csharp
public sealed class PythonScriptExecutor : IScriptExecutor
{
    private readonly ILogger<PythonScriptExecutor> _logger;

    public PythonScriptExecutor(ILogger<PythonScriptExecutor> logger)
    {
        _logger = logger;
    }

    public async Task<ScriptExecutionResult> ExecuteAsync(
        ScriptExecutionRequest request,
        CancellationToken cancellationToken = default)
    {
        var startedAt = DateTimeOffset.UtcNow;
        var stopwatch = Stopwatch.StartNew();

        try
        {
            // Python.NET / CPython execution belongs in this microservice,
            // not inside Shared.Foundation.
            // Example placeholder:
            await Task.Delay(100, cancellationToken);

            stopwatch.Stop();

            return new ScriptExecutionResult
            {
                Success = true,
                Status = ScriptExecutionStatus.Succeeded,
                Output = $"Script '{request.ScriptName}' executed successfully.",
                Error = null,
                ExitCode = 0,
                Duration = stopwatch.Elapsed,
                StartedAt = startedAt,
                CompletedAt = DateTimeOffset.UtcNow,
                CorrelationId = request.CorrelationId
            };
        }
        catch (OperationCanceledException)
        {
            stopwatch.Stop();

            return new ScriptExecutionResult
            {
                Success = false,
                Status = ScriptExecutionStatus.Cancelled,
                Output = null,
                Error = "Script execution was cancelled.",
                ExitCode = null,
                Duration = stopwatch.Elapsed,
                StartedAt = startedAt,
                CompletedAt = DateTimeOffset.UtcNow,
                CorrelationId = request.CorrelationId
            };
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Script execution failed for {ScriptName}", request.ScriptName);

            return new ScriptExecutionResult
            {
                Success = false,
                Status = ScriptExecutionStatus.Failed,
                Output = null,
                Error = ex.Message,
                ExitCode = null,
                Duration = stopwatch.Elapsed,
                StartedAt = startedAt,
                CompletedAt = DateTimeOffset.UtcNow,
                CorrelationId = request.CorrelationId
            };
        }
    }
}
```

Registration example in consuming Python microservice:

```csharp
builder.Services.AddScriptingAbstractions();
builder.Services.AddScoped<IScriptExecutor, PythonScriptExecutor>();
```

Usage from a CQRS command handler:

```csharp
public sealed record RunPythonScriptCommand(
    string ScriptName,
    IReadOnlyDictionary<string, object?> Parameters)
    : ICommand<ScriptExecutionResult>;

public sealed class RunPythonScriptCommandHandler
    : ICommandHandler<RunPythonScriptCommand, ScriptExecutionResult>
{
    private readonly IScriptExecutor _scriptExecutor;

    public RunPythonScriptCommandHandler(IScriptExecutor scriptExecutor)
    {
        _scriptExecutor = scriptExecutor;
    }

    public async Task<ScriptExecutionResult> Handle(
        RunPythonScriptCommand request,
        CancellationToken cancellationToken)
    {
        return await _scriptExecutor.ExecuteAsync(
            new ScriptExecutionRequest
            {
                ScriptName = request.ScriptName,
                Parameters = request.Parameters,
                Timeout = TimeSpan.FromMinutes(5),
                CorrelationId = Guid.NewGuid().ToString("N")
            },
            cancellationToken);
    }
}
```

Optional no-op registration for tests or placeholder services:

```csharp
builder.Services.AddNoOpScriptExecutor();
```

Optional in-memory catalog registration:

```csharp
builder.Services.AddInMemoryScriptCatalog(catalog =>
{
    catalog.RegisterScript(new ScriptDefinition
    {
        Name = "Claims.Transform",
        Description = "Transforms inbound claims data.",
        Engine = "python",
        DefaultTimeout = TimeSpan.FromMinutes(5),
        IsEnabled = true
    });
});
```

---

## Using AutoMapper

> **New in 1.7.2:** Shared.Foundation upgraded AutoMapper to **15.1.1** (from 12.0.1) to resolve the NU1903 security advisory (GHSA-rvv3-g6hj-g44x) and removed the deprecated `AutoMapper.Extensions.Microsoft.DependencyInjection` package. DI registration is now built into AutoMapper, so no separate package is required.

### Create Mapping Profile

```csharp
using Shared.Foundation.Application.Mapping;

public class ProductMappingProfile : BaseAutoMapperProfile
{
    public ProductMappingProfile()
    {
        // Entity to DTO
        CreateMap<Product, ProductDto>();
        
        // DTO to Entity
        CreateMap<ProductDto, Product>();
        
        // With custom mapping
        CreateMap<Order, OrderDto>()
            .ForMember(dest => dest.CustomerName, 
                opt => opt.MapFrom(src => $"{src.Customer.FirstName} {src.Customer.LastName}"));
    }
}
```

### Using AutoMapper in Services

```csharp
using AutoMapper;

public class ProductService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public ProductService(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    // Map entity to DTO
    public async Task<ProductDto?> GetProductDtoAsync(int id)
    {
        var product = await _unitOfWork.Repository<Product>().GetByIdAsync(id);
        return _mapper.Map<ProductDto>(product);
    }

    // Map DTO to entity
    public async Task<ProductDto> CreateProductAsync(ProductDto productDto)
    {
        var product = _mapper.Map<Product>(productDto);
        await _unitOfWork.Repository<Product>().AddAsync(product);
        await _unitOfWork.SaveChangesAsync();

        return _mapper.Map<ProductDto>(product);
    }

    // Map collection
    public async Task<List<ProductDto>> GetAllProductsAsync()
    {
        var products = await _unitOfWork.Repository<Product>().GetAllAsync();
        return _mapper.Map<List<ProductDto>>(products);
    }
}
```

---

## Using Excel Services

**Shared.Foundation** includes fully licensed **Aspose.Cells** (via Aspose.Total for .NET license). The license is automatically applied when you call `AddAsposeExcel()`, ensuring no evaluation watermarks or limitations.

### Service Registration


```csharp
using Shared.Foundation.Infrastructure.Files.Interfaces;

public class ReportService
{
    private readonly IExcelService _excelService;
    private readonly IUnitOfWork _unitOfWork;

    public ReportService(IExcelService excelService, IUnitOfWork unitOfWork)
    {
        _excelService = excelService;
        _unitOfWork = unitOfWork;
    }

    // Export products to Excel
    public async Task<MemoryStream> ExportProductsToExcelAsync()
    {
        var products = await _unitOfWork.Repository<Product>().GetAllAsync();
        
        var data = products.Select(p => new Dictionary<string, object>
        {
            ["Product ID"] = p.Id,
            ["Name"] = p.Name,
            ["Price"] = p.Price,
            ["Stock"] = p.Stock,
            ["Created Date"] = ((AuditableEntity)p).CreatedAt
        }).ToList();

        return await _excelService.WriteExcelAsync(data, "Products");
    }

    // Export with custom headers
    public async Task<MemoryStream> ExportOrdersAsync()
    {
        var orders = await _unitOfWork.Repository<Order>().GetAllAsync();
        
        var data = orders.Select(o => new Dictionary<string, object>
        {
            ["OrderNumber"] = o.OrderNumber,
            ["TotalAmount"] = o.TotalAmount,
            ["OrderDate"] = o.OrderDate,
            ["CustomerId"] = o.CustomerId
        }).ToList();

        var headers = new List<string> { "Order #", "Total", "Date", "Customer ID" };

        return await _excelService.WriteExcelAsync(data, headers, "Orders");
    }
}
```

### Import from Excel

```csharp
public class ImportService
{
    private readonly IExcelService _excelService;
    private readonly IUnitOfWork _unitOfWork;

    public async Task<int> ImportProductsFromExcelAsync(Stream excelStream)
    {
        // Read Excel file
        var data = await _excelService.ReadExcelAsync(excelStream, worksheetIndex: 0, hasHeader: true);
        
        var products = new List<Product>();
        
        foreach (var row in data)
        {
            var product = new Product
            {
                Name = row["Name"].ToString()!,
                Price = Convert.ToDecimal(row["Price"]),
                Stock = Convert.ToInt32(row["Stock"])
            };
            
            products.Add(product);
        }

        // Save to database
        await _unitOfWork.Repository<Product>().AddRangeAsync(products);
        await _unitOfWork.SaveChangesAsync();

        return products.Count;
    }
}
```

### Download Excel in API

```csharp
[ApiController]
[Route("api/[controller]")]
public class ReportsController : ControllerBase
{
    private readonly IExcelService _excelService;

    [HttpGet("products/export")]
    public async Task<IActionResult> ExportProducts()
    {
        // Generate Excel
        var excelStream = await GenerateProductsExcelAsync();
        
        // Return as file download
        return File(
            excelStream.ToArray(),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "products.xlsx");
    }

    [HttpPost("products/import")]
    public async Task<IActionResult> ImportProducts(IFormFile file)
    {
        if (file == null || file.Length == 0)
        {
            return BadRequest("No file uploaded");
        }

        using var stream = file.OpenReadStream();
        var count = await ImportProductsFromExcelAsync(stream);
        
        return Ok(new { ImportedCount = count });
    }
}
```

---

## Complete Integration Examples

### Example 1: Simple API with Caching

```csharp
// Program.cs
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddPersistence<AppDbContext>(builder.Configuration);
builder.Services.AddRedisCache(builder.Configuration.GetSection("RedisOptions"));
builder.Services.AddSharedFoundation(builder.Configuration, typeof(ApplicationAssemblyMarker).Assembly);
builder.Services.AddControllers();

var app = builder.Build();
app.UseAuthorization();
app.MapControllers();
app.Run();

// ProductsController.cs
[ApiController]
[Route("api/[controller]")]
public class ProductsController : ControllerBase
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICacheService _cache;
    private readonly IMapper _mapper;

    public ProductsController(IUnitOfWork unitOfWork, ICacheService cache, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _cache = cache;
        _mapper = mapper;
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ProductDto>> Get(int id)
    {
        var product = await _cache.GetOrCreateAsync(
            $"product:{id}",
            async () => await _unitOfWork.Repository<Product>().GetByIdAsync(id),
            TimeSpan.FromMinutes(30));

        if (product == null)
            return NotFound();

        return Ok(_mapper.Map<ProductDto>(product));
    }

    [HttpPost]
    public async Task<ActionResult<ProductDto>> Create([FromBody] ProductDto productDto)
    {
        var product = _mapper.Map<Product>(productDto);
        await _unitOfWork.Repository<Product>().AddAsync(product);
        await _unitOfWork.SaveChangesAsync();

        await _cache.SetAsync($"product:{product.Id}", product, TimeSpan.FromMinutes(30));

        return CreatedAtAction(nameof(Get), new { id = product.Id }, _mapper.Map<ProductDto>(product));
    }
}
```

### Example 2: Authenticated API with JWT

```csharp
// Program.cs
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddPersistence<AppDbContext>(builder.Configuration);
builder.Services.AddIdentitySupport<ApplicationUser, AppDbContext>();
builder.Services.AddJwtAuthentication(builder.Configuration.GetSection("JwtOptions"));
builder.Services.AddControllers();

var app = builder.Build();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();

// AuthController.cs
[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IIdentityService<ApplicationUser> _identityService;
    private readonly IJwtTokenService _jwtTokenService;

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterDto dto)
    {
        var user = new ApplicationUser
        {
            UserName = dto.Email,
            Email = dto.Email,
            FirstName = dto.FirstName,
            LastName = dto.LastName
        };

        var (success, errors) = await _identityService.CreateUserAsync(user, dto.Password);

        if (!success)
            return BadRequest(new { Errors = errors });

        return Ok(new { Message = "User registered successfully" });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        var user = await _identityService.FindByEmailAsync(dto.Email);
        
        if (user == null || !await _identityService.CheckPasswordAsync(user, dto.Password))
            return Unauthorized();

        var token = _jwtTokenService.GenerateToken(user.Id, user.UserName!);

        return Ok(new { Token = token });
    }
}

// Protected Controller
[Authorize]
[ApiController]
[Route("api/[controller]")]
public class OrdersController : ControllerBase
{
    private readonly IUnitOfWork _unitOfWork;

    [HttpGet]
    public async Task<IActionResult> GetMyOrders()
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        
        var orders = await _unitOfWork.Repository<Order>()
            .FindAsync(o => o.UserId == userId);

        return Ok(orders);
    }
}
```

### Example 3: Complete Microservice Setup

```csharp
// Program.cs - Full featured microservice
var builder = WebApplication.CreateBuilder(args);

// Database & Persistence
builder.Services.AddPersistence<OrderDbContext>(builder.Configuration, "OrderConnection");

// Redis Caching
builder.Services.AddRedisCache(
    builder.Configuration.GetSection("RedisOptions"),
    options =>
    {
        options.ProjectName = "OrderService";
        options.Environment = builder.Environment.EnvironmentName;
    });

// Identity & Authentication
builder.Services.AddIdentitySupport<ApplicationUser, OrderDbContext>();
builder.Services.AddJwtAuthentication(builder.Configuration.GetSection("JwtOptions"));

// AutoMapper
builder.Services.AddSharedFoundation(builder.Configuration, typeof(ApplicationAssemblyMarker).Assembly);

// Excel Services
builder.Services.AddAsposeExcel();

// Application Services
builder.Services.AddScoped<IOrderService, OrderService>();
builder.Services.AddScoped<IProductService, ProductService>();
builder.Services.AddScoped<IReportService, ReportService>();

// API Configuration
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
```

---

## Version History

### v3.0.2

Pins `MassTransit`, `MassTransit.Azure.ServiceBus.Core`, and `MassTransit.EntityFrameworkCore` to `8.5.12` (Apache-2.0 open source) so Azure Service Bus hosts start without requiring a commercial Massient v9 license. Update `Shared.Foundation` (and `SharedFoundation.ContractGate` where referenced) to `3.0.2`.

### v3.0.1

Update both package references together. No registration changes are needed when upgrading from 3.0.0. Foundation CI no longer requests an Aspose secure file; to verify licensed XLSX export locally, set `ASPOSE_TEST_LICENSE_PATH` to a valid license before running the Foundation tests.

### v3.0.0

Targets .NET 11 only. See [Upgrading from 2.x to 3.0.0](#upgrading-from-2x-to-300) for deployment prerequisites and integration checks.

### v2.0.8
- **Security and dependency remediation release**
    - Upgraded `AutoMapper` to `15.1.4` to address high-severity advisories
    - Upgraded SignalR packages to `10.0.15` and `Microsoft.Azure.SignalR` to `1.34.0`
    - Upgraded `StackExchange.Redis` to `2.13.23` and `Azure.Identity` to `1.17.2`
    - Upgraded `Microsoft.Extensions.DependencyInjection.Abstractions` and `Microsoft.Extensions.Options.ConfigurationExtensions` to `10.0.15` for aligned transitive dependency resolution
    - Added explicit `SQLitePCLRaw.lib.e_sqlite3` `2.1.14` pin in `Shared.Foundation.Tests` and pinned `TUnit` to `1.87.0`

### v2.0.7
- **Version alignment (`2.0.7`) and isolated `SharedFoundation.ContractGate` development extension**
    - Incremented `Shared.Foundation` package version to `2.0.7` while keeping the production library free of `Swashbuckle.AspNetCore.SwaggerGen` and `Microsoft.OpenApi` dependencies
    - Added the companion development-only `SharedFoundation.ContractGate` (`2.0.7`) extension project containing `TraceContextMiddleware` / `UseSharedFoundationTraceContext()` and `OktaBearerOpenApiExtensions.AddSharedFoundationOktaSecurity()` with fail-closed `Development` / `dev` environment isolation (`AddSharedFoundationContractGate` / `UseSharedFoundationContractGate`)

### v2.0.6
- **Runtime Aspose.Cells license resolution**
    - Prioritizes runtime Aspose.Cells license files before falling back to embedded resources
    - Supports `RequireAsposeLicense` verification without leaking license contents
    - Removes the placeholder `contentFiles` copy that could overwrite service license files

### v2.0.5
- **Dependency Graph contract expansion for PricingAnalysis orchestration**
    - Added `PricingAnalysisDependencyNodeChangedV1` to `Application/Contracts/DependencyGraph/` for TAPS.PricingAnalysis source-node change notifications
    - Updated dependency-graph contract documentation and package reference snippets to `2.0.5`

### v2.0.4
- **Exception-handling centralization and cleanup reliability hardening**
    - Centralized HTTP exception logging while preserving existing error responses
    - Removed redundant exception wrappers and retained primary operation failure context
    - Preserved cleanup diagnostics through structured metadata without masking root exceptions

### v2.0.3
- **Security dependency patch release**
    - Upgraded SignalR packages to `10.0.13` to resolve NU1903 (`Microsoft.AspNetCore.SignalR.Common`)
    - Upgraded `MessagePack` to `2.5.303` for the shared package baseline
    - Added explicit `System.Security.Cryptography.Pkcs` pin to `9.0.21` to remove NU1902/NU1903 transitive vulnerability warnings
    - Updated package reference snippets to `2.0.3`

### v2.0.2
- **SignalR documentation and package alignment update**
    - Updated usage examples for provider-based SignalR setup (`SignalR:Provider` with Azure, Redis, or InMemory)
    - Added Azure SignalR and environment-variable configuration examples (`ConnectionStrings:AzureSignalR`)
    - Updated package reference snippets to `2.0.2`

### v2.0.1
- **DevOps-compatible centralized Lucky Penny licensing**
    - Resolves the bundle license from `LUCKYPENNY_LICENSE_KEY`, `LuckyPennyLicense:LicenseKey`, or `LuckyPennyLicense:SecretKey`
    - Applies one resolved key to MediatR and AutoMapper through `AddSharedFoundation`
    - Ignores empty values and the literal placeholder `LUCKYPENNY_LICENSE_KEY`
    - Keeps vendor license logs suppressed to avoid exposing decoded license metadata

### v2.0.0
- **Centralized MediatR and AutoMapper registration**
    - Replaced standalone vendor registration helpers with `AddSharedFoundation(configuration, applicationAssemblies)`
    - Added `SharedFoundationOptions` for pipeline behavior switches
    - Requires explicit application assemblies for handler/profile scanning
    - Includes Aspose Excel registration in the shared entry point

### v1.8.7
- **Retry-aware persistence and command transactions**
    - Added `UseSharedFoundationSqlServer()` for centralized SQL Server command timeout and transient retry configuration (`Database:CommandTimeoutSeconds`, `Database:EnableRetryOnFailure`, `Database:MaxRetryCount`, `Database:MaxRetryDelaySeconds`)
    - Added `IUnitOfWork.ExecuteInTransactionAsync()` and updated `TransactionBehavior` to run command handlers inside EF Core provider execution strategies
    - Added `IIdempotentCommand` and `IdempotencyFingerprint` for stable request fingerprinting in consuming services
    - Expanded `GlobalExceptionMiddleware` mappings for concurrency conflicts, database conflicts, SQL timeouts, transient SQL failures, request cancellations, and generic timeouts

### v1.8.3
- **Global exception mapping consistency**
    - Added `KeyNotFoundException` mapping to HTTP 404 (`Resource Not Found`) in `GlobalExceptionMiddleware`
    - Preserves standardized error response shape while classifying missing-resource reads as true not-found responses

### v1.8.1
- **Message bus startup hardening & documentation alignment**
    - Hardened MassTransit host startup with `WaitUntilStarted = true` and bounded 30-second `StartTimeout`/`StopTimeout` for predictable, fail-fast bus lifecycle behavior
    - Corrected the SignalR registration examples to match the implementation: `AddSignalRWithPresenceTracking(IConfiguration)` and `AddSignalRWithRedisBackplane(IConfiguration, redisConnectionString)`
    - Documented `IUnitOfWorkScope` in the Application interface structure and placed `GenericRepository` under `Infrastructure/Persistence/Repositories/`
    - Removed a duplicate AutoMapper entry from the Technology Stack

### v1.8.0
- **Azure Service Bus transport, Dependency Graph contracts, targeted command delivery**
    - Azure Service Bus is now the canonical transport for all deployed and emulator environments; InMemory is reserved for isolated tests only
    - Added connection-string hosting path for the local Azure Service Bus Emulator
    - Added managed-identity hosting path via `FullyQualifiedNamespace` for cloud Azure deployments
    - Added direct `Azure.Messaging.ServiceBus 7.18.2` package reference to ensure emulator support (`UseDevelopmentEmulator=true`) regardless of transitive dependency resolution
    - `MessageBusOptions.ResolveQueueName()` applies `EndpointPrefix` exactly once (idempotent)
    - Added versioned Dependency Graph contracts in `Application/Contracts/DependencyGraph/`:
      `DependencyNodeChangedV1`, `PricingDependencyNodeChangedV1`, `AssumptionsDependencyNodeChangedV1`,
      `RecalculateDependencyNodeV1`, `DependencyNodePreparedForReviewV1`, `DependencyNodeRecalculatedV1`,
      `DependencyNodeRecalculationFailedV1`, `DependencyCalculationContextV1`,
      `DependencyCalculationInputRequestV1`, `DependencyCalculationInputResponseV1`,
      `DependencyCalculationResultWriteRequestV1`, `DependencyCalculationPersistenceAckV1`
    - Added `MassTransit.EntityFrameworkCore 8.3.0` for EF Core outbox support
    - Added `Azure.Identity 1.14.2` for managed-identity credential resolution

### v1.7.9
- **Message bus abstraction (MassTransit)**
    - Added `IMessageBus` for publishing integration events and sending commands across microservice boundaries
    - Added `IIntegrationEvent` marker interface and `IntegrationEvent` base record (auto-populated `EventId` and `OccurredOnUtc`)
    - Added MassTransit-backed `MassTransitMessageBus` implementation
    - Added `MessageBusOptions` bound from the `MessageBus` configuration section
    - Added `AddMessageBus()` DI extension; transport selected from configuration
    - Added `MassTransit 8.3.0` package reference

### v1.7.8
- **Configurable detailed error responses**
    - Added `GlobalExceptionHandlingOptions` with a `DetailedErrors` flag consumed by `GlobalExceptionMiddleware`
    - Unexpected (500) exceptions return their real message when `DetailedErrors` is enabled or the environment is `Development`, and the generic `"An unexpected error occurred."` otherwise
    - Detail exposure is decoupled from the environment name, enabling per-environment control via `ApiSettings:DetailedErrors` (fixes hosted environments named `dev`/`uat`/`qa` collapsing 500 messages)
    - Mapped domain exceptions still return their real messages in all environments; stack traces are never exposed
    - Added `AddSharedFoundationExceptionHandling` overloads accepting `IConfiguration` (binds `ApiSettings` by default) or an options delegate; the parameterless overload remains and defaults to `DetailedErrors = false`

### v1.7.7
- **Authorization and dependency security hardening**
    - Added `ForbiddenException` and mapped it to HTTP 403 in `GlobalExceptionMiddleware`
    - Pinned vulnerable transitive dependencies to patched versions: `MessagePack` `2.5.301` and `SkiaSharp` `2.88.6`

### v1.7.6
- **Version and dependency alignment**
    - Bumped Shared.Foundation package version to `1.7.6`
    - Reverted `Aspose.Cells` dependency to `23.5.0` for compatibility validation

### v1.7.5
- **Global exception middleware DI lifetime fix**
    - Resolved `IApplicationLogger<GlobalExceptionMiddleware>` per request instead of from the middleware constructor
    - Prevents scoped-from-root startup failures when consumers enable `UseSharedFoundationExceptionHandling()`
    - Preserves existing standardized JSON error responses, exception status mapping, structured logging, and TraceId correlation
    - Keeps `IApplicationLogger<T>` scoped for MediatR behaviors and request-aware logging enrichment

### v1.7.4
- **Runtime-agnostic script execution abstractions**
    - Added generic script execution abstractions
    - Added `IScriptExecutor` for runtime-agnostic script execution
    - Added `ScriptExecutionRequest`, `ScriptExecutionResult`, and `ScriptExecutionStatus`
    - Added `IScriptCatalog` and in-memory catalog support
    - Added `NoOpScriptExecutor` for testing and architecture consistency
    - Added script-specific exceptions
    - Added DI extensions for scripting abstractions
    - Intentionally kept CPython/Python.NET implementation out of Shared.Foundation to preserve clean boundaries

### v1.7.3
- **EF Core package alignment**
    - Aligned `Microsoft.EntityFrameworkCore`, `Microsoft.EntityFrameworkCore.Relational`, `Microsoft.EntityFrameworkCore.SqlServer`, and `Microsoft.AspNetCore.Identity.EntityFrameworkCore` to **10.0.7**
    - Aligned `Microsoft.Extensions.DependencyInjection.Abstractions` and `Microsoft.Extensions.Options.ConfigurationExtensions` to **10.0.7** to avoid downgrade/version skew with EF Core and Identity dependencies
    - Confirmed package restore/build alignment on stable .NET 10 (`net10.0`)

### v1.7.2
- **AutoMapper security remediation and dependency modernization**
    - Upgraded AutoMapper from **12.0.1** to **15.1.1** to address GHSA-rvv3-g6hj-g44x (NU1903 security advisory)
    - Removed deprecated `AutoMapper.Extensions.Microsoft.DependencyInjection` package — DI registration is now included in AutoMapper
    - Confirmed package build/pack alignment on stable .NET 10 (`net10.0`)

### v1.7.1
- **Isolated Unit of Work factory**
  - New `IUnitOfWorkFactory` and `IUnitOfWorkScope` for creating isolated Unit of Work instances per operation (e.g., per-sheet ingestion)
  - Enables independent DbContext scope and transaction boundaries per operation

### v1.7.0
- **High-performance bulk insert (insert-only)**
  - New `IBulkInsertService` surfaced on `IUnitOfWork.BulkInsert`, optimized with SqlBulkCopy for SQL Server
  - Insert-only, change-tracking-free path with batch size, timeout, and keep-identity options

### v1.6.0
- **Production-ready logging & global exception handling**
  - New `IApplicationLogger<T>` abstraction with trace/correlation enrichment
  - Global exception middleware with standardized JSON error responses

### v1.5.1
- **Per-command opt-out for TransactionBehavior** via `ISkipTransaction` marker

### v1.5.0
- **Raw SQL Execution as first-class capability** with `IRawSqlExecutor`, `IQueryProvider`, transaction integration, and parameterized queries

### v1.4.0
- **MediatR & CQRS Pattern** with pipeline behaviors (Transaction, Validation, Logging, Caching)

### v1.3.1
- **NoOpUnitOfWork** for database-free microservices

### v1.3.0
- **SignalR real-time communication** and **Okta authentication & authorization**

---

## Troubleshooting

### Common Issues

**Issue: "Unable to resolve service for type IUnitOfWork"**
- Solution: Ensure you've called `AddPersistence<YourDbContext>()` in Program.cs

**Issue: "Redis connection failed"**
- Solution: Check Redis is running and connection string is correct
- Solution: Set `AbortOnConnectFail = false` for better fault tolerance

**Issue: "JWT token validation failed"**
- Solution: Ensure SecretKey is at least 32 characters
- Solution: Check Issuer and Audience match between token generation and validation

**Issue: "AutoMapper configuration errors"**
- Solution: Ensure you've called `AddSharedFoundation(configuration, applicationAssemblies)` with correct assembly
- Solution: Verify all mappings are configured in profile classes

**Issue: "NU1903 warning for AutoMapper"**
- Solution: Use Shared.Foundation package version `2.0.8` or later (ships AutoMapper `15.1.4`)

---

## Best Practices

1. **Always use Unit of Work** for database operations
2. **Cache frequently accessed data** with appropriate expiration
3. **Use transactions** for multi-entity operations
4. **Implement proper error handling** in services
5. **Use DTOs** for API responses (don't expose entities directly)
6. **Validate input** before database operations
7. **Log important operations** using ILogger
8. **Use async/await** consistently
9. **Clean up resources** properly (using statements)
10. **Test with mocked interfaces** for unit tests

---

## Next Steps

1. Create your DbContext inheriting from `BaseDbContext`
2. Create your entities inheriting from `BaseEntity` or `AuditableEntity`
3. Configure services in Program.cs
4. Add appsettings.json configuration
5. Create your services using injected interfaces
6. Build and run your application

For complete examples and advanced scenarios, see the project documentation.
