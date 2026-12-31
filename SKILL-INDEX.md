# Skill routing

After applicable local consent, match [external metadata](governance/external-skills-manifest.json) separately. Require explicit external approval before loading.

Match metadata AND task. PackageVersion alone is not a reference; conditional or imported values may be unknown. Follow only the relevant section. Read skill bodies only after approval.

| Metadata or task | Section |
|---|---|
| *.csproj or SDK pin in global.json | [dotnet](#dotnet) |
| Sdk=Microsoft.NET.Sdk.Web or FrameworkReference=Microsoft.AspNetCore.App | [dotnet-aspnetcore](#dotnet-aspnetcore) |
| PackageReference=Microsoft.EntityFrameworkCore* or explicitly requested data access | [dotnet-data](#dotnet-data) |
| *.csproj + requested profiling, dumps or diagnostic task | [dotnet-diag](#dotnet-diag) |
| *.csproj or Directory.Build.props + requested build work | [dotnet-msbuild](#dotnet-msbuild) |
| PackageReference or ManagePackageVersionsCentrally=true + package task | [dotnet-nuget](#dotnet-nuget) |
| TargetFramework(s) + requested compatibility or migration task | [dotnet-upgrade](#dotnet-upgrade) |
| IsTestProject=true, test SDK or test framework PackageReference | [dotnet-test](#dotnet-test) |
| Test SDK/framework PackageReference + explicit matching migration | [dotnet-test-migration](#dotnet-test-migration) |
| AI package reference or explicit .NET AI integration task | [dotnet-ai](#dotnet-ai) |
| Sdk=Microsoft.NET.Sdk.BlazorWebAssembly; Web SDK alone is inconclusive | [dotnet-blazor](#dotnet-blazor) |
| UseMaui=true | [dotnet-maui](#dotnet-maui) |
| UseWindowsForms=true | [dotnet-winforms](#dotnet-winforms) |
| Explicit template task; existing project not required | [dotnet-template-engine](#dotnet-template-engine) |
| *.csproj + explicitly requested specialist task | [dotnet-advanced](#dotnet-advanced) |

## dotnet

| Requested task or specific evidence | Skill |
|---|---|
| .NET 11 + C# 15 enterprise code generation or review: union types, closed hierarchies, [with(...)], extension indexers, labeled break/continue, FullJoin, memory streams, ZstandardStream, IAsyncStartupValidator, ASP.NET Core Web API, CQRS, EF Core 11, Repository Pattern, Unit of Work, AutoMapper | [dotnet-csharp15-enterprise-governance](local-skills/dotnet-csharp15-enterprise-governance/SKILL.md) |
| C# 15 (.NET 11) memory safety, zero-allocation hot paths, AOT source generation, and async concurrency: narrow unsafe scopes, Span<T>/Memory<T>/ArrayPool<T>/SearchValues<T>, [LoggerMessage]/[JsonSerializable]/[GeneratedRegex], CancellationToken propagation, no .Result/.Wait() or async void | [csharp-15-safety-performance](local-skills/csharp-15-safety-performance/SKILL.md) |
| C# 15 (.NET 11) modern idioms and syntax refactoring: union types with exhaustive switch (no _ catch-all), closed hierarchies, collection expression [with(...)] arguments, extension indexers, labeled break/continue, primary constructors, required/init, params ReadOnlySpan<T>, raw string literals | [csharp-15-modern-idioms](local-skills/csharp-15-modern-idioms/SKILL.md) |
| Code audit and vulnerability scanning: OWASP Top 10 for .NET, SQL injection parameterization, safe JSON/polymorphic deserialization, secret scanning, SSRF, authorization policies, dotnet list package --vulnerable --include-transitive, CAxxxx/Sxxxx analyzers | [dotnet-security-code-audit](local-skills/dotnet-security-code-audit/SKILL.md) |
| MANDATORY on all .NET project starts/edits: SharedFoundation 4.0.1 (net11.0 / C# 15) Clean Architecture, IUnitOfWork, IGenericRepository<T>, zero direct DbContext in Application/API, IRawSqlExecutor/IQueryProvider, MediatR 15 behaviors, GlobalExceptionMiddleware, MassTransit 8.5.12 IMessageBus, AddBuildingBlocksSpatial, Redis, Okta/SignalR, Aspose 23.5.0 | [shared-foundation-governance](local-skills/shared-foundation-governance/SKILL.md) |
| SOLID and software engineering guardrails: SRP (<= 4 constructor dependencies), OCP (Strategy or C# 15 union dispatch), LSP, ISP (<= 5-7 interface methods), DIP, YAGNI, DRY Rule of Three, KISS (<= 2 nesting depth, <= 40 LOC), Composition over Inheritance, Law of Demeter | [engineering-principles-guardrails](local-skills/engineering-principles-guardrails/SKILL.md) |
| Software design and architecture patterns (.NET 11 / C# 15): Clean/Hexagonal Architecture, CQRS, Vertical Slices, GoF selection matrix (Strategy, Decorator, Adapter, Chain of Responsibility, Factory/Builder, Domain Events), Transactional Outbox, Idempotency, HTTP/gRPC StandardResilienceHandler | [design-and-architecture-patterns](local-skills/design-and-architecture-patterns/SKILL.md) |
| csharp expert | [csharp-expert](plugins/dotnet/skills/csharp-expert/SKILL.md) |
| csharp refactoring | [csharp-refactoring](plugins/dotnet/skills/csharp-refactoring/SKILL.md) |
| dotnet breaking changes | [dotnet-breaking-changes](plugins/dotnet/skills/dotnet-breaking-changes/SKILL.md) |
| msbuild | [msbuild](plugins/dotnet/skills/msbuild/SKILL.md) |
| setup local sdk | [setup-local-sdk](plugins/dotnet/skills/setup-local-sdk/SKILL.md) |

## dotnet-aspnetcore

| Requested task or specific evidence | Skill |
|---|---|
| .NET 11 Web API & SignalR enterprise governance: Minimal APIs & Controllers, OpenAPI 3.2 schemas, AsyncValidationAttribute/IAsyncValidatableObject, IAsyncStartupValidator, RFC 9457 ProblemDetails, rate limiting, strict IUnitOfWork/Repository DbContext boundary, SignalR resilience | [dotnet-aspnetcore-webapi-governance](local-skills/dotnet-aspnetcore-webapi-governance/SKILL.md) |
| convert blazor server to webapp | [convert-blazor-server-to-webapp](plugins/dotnet-aspnetcore/skills/convert-blazor-server-to-webapp/SKILL.md) |
| dotnet webapi | [dotnet-webapi](plugins/dotnet-aspnetcore/skills/dotnet-webapi/SKILL.md) |

## dotnet-data

| Requested task or specific evidence | Skill |
|---|---|
| PackageReference=Microsoft.EntityFrameworkCore or provider + query optimization | [optimizing-ef-core-queries](plugins/dotnet-data/skills/optimizing-ef-core-queries/SKILL.md) |
| create datadriven aspnetcore | [create-datadriven-aspnetcore](plugins/dotnet-data/skills/create-datadriven-aspnetcore/SKILL.md) |

## dotnet-diag

| Requested task or specific evidence | Skill |
|---|---|
| analyzing dotnet performance | [analyzing-dotnet-performance](plugins/dotnet-diag/skills/analyzing-dotnet-performance/SKILL.md) |
| android tombstone symbolication | [android-tombstone-symbolication](plugins/dotnet-diag/skills/android-tombstone-symbolication/SKILL.md) |
| apple crash symbolication | [apple-crash-symbolication](plugins/dotnet-diag/skills/apple-crash-symbolication/SKILL.md) |
| clr activation debugging | [clr-activation-debugging](plugins/dotnet-diag/skills/clr-activation-debugging/SKILL.md) |
| dotnet trace collect | [dotnet-trace-collect](plugins/dotnet-diag/skills/dotnet-trace-collect/SKILL.md) |
| dump collect | [dump-collect](plugins/dotnet-diag/skills/dump-collect/SKILL.md) |
| microbenchmarking | [microbenchmarking](plugins/dotnet-diag/skills/microbenchmarking/SKILL.md) |

## dotnet-msbuild

| Requested task or specific evidence | Skill |
|---|---|
| binlog failure analysis | [binlog-failure-analysis](plugins/dotnet-msbuild/skills/binlog-failure-analysis/SKILL.md) |
| binlog generation | [binlog-generation](plugins/dotnet-msbuild/skills/binlog-generation/SKILL.md) |
| build parallelism | [build-parallelism](plugins/dotnet-msbuild/skills/build-parallelism/SKILL.md) |
| build perf baseline | [build-perf-baseline](plugins/dotnet-msbuild/skills/build-perf-baseline/SKILL.md) |
| build perf diagnostics | [build-perf-diagnostics](plugins/dotnet-msbuild/skills/build-perf-diagnostics/SKILL.md) |
| check bin obj clash | [check-bin-obj-clash](plugins/dotnet-msbuild/skills/check-bin-obj-clash/SKILL.md) |
| copy to output directory | [copy-to-output-directory](plugins/dotnet-msbuild/skills/copy-to-output-directory/SKILL.md) |
| directory build organization | [directory-build-organization](plugins/dotnet-msbuild/skills/directory-build-organization/SKILL.md) |
| eliminate redundant restores | [eliminate-redundant-restores](plugins/dotnet-msbuild/skills/eliminate-redundant-restores/SKILL.md) |
| eval performance | [eval-performance](plugins/dotnet-msbuild/skills/eval-performance/SKILL.md) |
| extension points | [extension-points](plugins/dotnet-msbuild/skills/extension-points/SKILL.md) |
| find repeated work within one build | [find-repeated-work-within-one-build](plugins/dotnet-msbuild/skills/find-repeated-work-within-one-build/SKILL.md) |
| including generated files | [including-generated-files](plugins/dotnet-msbuild/skills/including-generated-files/SKILL.md) |
| incremental build | [incremental-build](plugins/dotnet-msbuild/skills/incremental-build/SKILL.md) |
| item management | [item-management](plugins/dotnet-msbuild/skills/item-management/SKILL.md) |
| msbuild antipatterns | [msbuild-antipatterns](plugins/dotnet-msbuild/skills/msbuild-antipatterns/SKILL.md) |
| msbuild modernization | [msbuild-modernization](plugins/dotnet-msbuild/skills/msbuild-modernization/SKILL.md) |
| property patterns | [property-patterns](plugins/dotnet-msbuild/skills/property-patterns/SKILL.md) |
| resolve project references | [resolve-project-references](plugins/dotnet-msbuild/skills/resolve-project-references/SKILL.md) |
| target authoring | [target-authoring](plugins/dotnet-msbuild/skills/target-authoring/SKILL.md) |
| troubleshoot binlog mcp | [troubleshoot-binlog-mcp](plugins/dotnet-msbuild/skills/troubleshoot-binlog-mcp/SKILL.md) |

## dotnet-nuget

| Requested task or specific evidence | Skill |
|---|---|
| Project PackageReference Version + requested centralization; central versions alone insufficient | [convert-to-cpm](plugins/dotnet-nuget/skills/convert-to-cpm/SKILL.md) |

## dotnet-upgrade

| Requested task or specific evidence | Skill |
|---|---|
| Nullable property + requested nullable migration | [migrate-nullable-references](plugins/dotnet-upgrade/skills/migrate-nullable-references/SKILL.md) |
| PublishAot=true or IsAotCompatible=true + AOT compatibility task | [dotnet-aot-compat](plugins/dotnet-upgrade/skills/dotnet-aot-compat/SKILL.md) |
| TargetFramework(s)=net10.0* + requested .NET 11 migration | [migrate-dotnet10-to-dotnet11](plugins/dotnet-upgrade/skills/migrate-dotnet10-to-dotnet11/SKILL.md) |
| TargetFramework(s)=net8.0* + requested .NET 9 migration | [migrate-dotnet8-to-dotnet9](plugins/dotnet-upgrade/skills/migrate-dotnet8-to-dotnet9/SKILL.md) |
| TargetFramework(s)=net9.0* + requested .NET 10 migration | [migrate-dotnet9-to-dotnet10](plugins/dotnet-upgrade/skills/migrate-dotnet9-to-dotnet10/SKILL.md) |
| thread abort migration | [thread-abort-migration](plugins/dotnet-upgrade/skills/thread-abort-migration/SKILL.md) |

## dotnet-test

| Requested task or specific evidence | Skill |
|---|---|
| New or updated feature, QA handoff or acceptance test plan | [feature-qa](local-skills/feature-qa/SKILL.md) |
| Reference only; never auto-select | [code-testing-agent](plugins/dotnet-test/skills/code-testing-agent/SKILL.md) |
| Reference only; never auto-select | [code-testing-extensions](plugins/dotnet-test/skills/code-testing-extensions/SKILL.md) |
| Reference only; never auto-select | [filter-syntax](plugins/dotnet-test/skills/filter-syntax/SKILL.md) |
| Reference only; never auto-select | [test-analysis-extensions](plugins/dotnet-test/skills/test-analysis-extensions/SKILL.md) |
| Sdk=MSTest.Sdk or PackageReference=MSTest.TestFramework/MSTest | [writing-mstest-tests](plugins/dotnet-test/skills/writing-mstest-tests/SKILL.md) |
| assertion quality | [assertion-quality](plugins/dotnet-test/skills/assertion-quality/SKILL.md) |
| code testing | [code-testing](plugins/dotnet-test/skills/code-testing/SKILL.md) |
| coverage analysis | [coverage-analysis](plugins/dotnet-test/skills/coverage-analysis/SKILL.md) |
| crap score | [crap-score](plugins/dotnet-test/skills/crap-score/SKILL.md) |
| detect static dependencies | [detect-static-dependencies](plugins/dotnet-test/skills/detect-static-dependencies/SKILL.md) |
| find untested sources | [find-untested-sources](plugins/dotnet-test/skills/find-untested-sources/SKILL.md) |
| generate testability wrappers | [generate-testability-wrappers](plugins/dotnet-test/skills/generate-testability-wrappers/SKILL.md) |
| global.json test.runner, project SDK, Microsoft.NET.Test.Sdk and MTP references | [platform-detection](plugins/dotnet-test/skills/platform-detection/SKILL.md) |
| global.json test.runner=Microsoft.Testing.Platform or MTP configuration + watch task | [mtp-hot-reload](plugins/dotnet-test/skills/mtp-hot-reload/SKILL.md) |
| grade tests | [grade-tests](plugins/dotnet-test/skills/grade-tests/SKILL.md) |
| migrate static to wrapper | [migrate-static-to-wrapper](plugins/dotnet-test/skills/migrate-static-to-wrapper/SKILL.md) |
| run tests | [run-tests](plugins/dotnet-test/skills/run-tests/SKILL.md) |
| scaffold dotnet test project | [scaffold-dotnet-test-project](plugins/dotnet-test/skills/scaffold-dotnet-test-project/SKILL.md) |
| test anti patterns | [test-anti-patterns](plugins/dotnet-test/skills/test-anti-patterns/SKILL.md) |
| test gap analysis | [test-gap-analysis](plugins/dotnet-test/skills/test-gap-analysis/SKILL.md) |
| test smell detection | [test-smell-detection](plugins/dotnet-test/skills/test-smell-detection/SKILL.md) |
| test tagging | [test-tagging](plugins/dotnet-test/skills/test-tagging/SKILL.md) |
| test value evidence | [test-value-evidence](plugins/dotnet-test/skills/test-value-evidence/SKILL.md) |
| testability obstacle | [testability-obstacle](plugins/dotnet-test/skills/testability-obstacle/SKILL.md) |

## dotnet-test-migration

| Requested task or specific evidence | Skill |
|---|---|
| MSTest.TestFramework or MSTest.Sdk version 3.x + requested migration | [migrate-mstest-v3-to-v4](plugins/dotnet-test-migration/skills/migrate-mstest-v3-to-v4/SKILL.md) |
| MSTest.TestFramework reference + resolved version <3 + requested migration | [migrate-mstest-v1v2-to-v3](plugins/dotnet-test-migration/skills/migrate-mstest-v1v2-to-v3/SKILL.md) |
| PackageReference=NUnit + explicit MSTest destination | [migrate-nunit-to-mstest](plugins/dotnet-test-migration/skills/migrate-nunit-to-mstest/SKILL.md) |
| PackageReference=xunit + requested v3 migration | [migrate-xunit-to-xunit-v3](plugins/dotnet-test-migration/skills/migrate-xunit-to-xunit-v3/SKILL.md) |
| PackageReference=xunit or xunit.v3 + explicit MSTest destination | [migrate-xunit-to-mstest](plugins/dotnet-test-migration/skills/migrate-xunit-to-mstest/SKILL.md) |
| VSTest configuration + explicit MTP migration; test SDK reference alone inconclusive | [migrate-vstest-to-mtp](plugins/dotnet-test-migration/skills/migrate-vstest-to-mtp/SKILL.md) |

## dotnet-ai

| Requested task or specific evidence | Skill |
|---|---|
| technology selection | [technology-selection](plugins/dotnet-ai/skills/technology-selection/SKILL.md) |

## dotnet-blazor

| Requested task or specific evidence | Skill |
|---|---|
| add aspire to blazor | [add-aspire-to-blazor](plugins/dotnet-blazor/skills/add-aspire-to-blazor/SKILL.md) |
| author component | [author-component](plugins/dotnet-blazor/skills/author-component/SKILL.md) |
| collect user input | [collect-user-input](plugins/dotnet-blazor/skills/collect-user-input/SKILL.md) |
| configure auth | [configure-auth](plugins/dotnet-blazor/skills/configure-auth/SKILL.md) |
| coordinate components | [coordinate-components](plugins/dotnet-blazor/skills/coordinate-components/SKILL.md) |
| create blazor project | [create-blazor-project](plugins/dotnet-blazor/skills/create-blazor-project/SKILL.md) |
| fetch and send data | [fetch-and-send-data](plugins/dotnet-blazor/skills/fetch-and-send-data/SKILL.md) |
| plan ui change | [plan-ui-change](plugins/dotnet-blazor/skills/plan-ui-change/SKILL.md) |
| support prerendering | [support-prerendering](plugins/dotnet-blazor/skills/support-prerendering/SKILL.md) |
| use igniteui blazor | [use-igniteui-blazor](plugins/dotnet-blazor/skills/use-igniteui-blazor/SKILL.md) |
| use js interop | [use-js-interop](plugins/dotnet-blazor/skills/use-js-interop/SKILL.md) |

## dotnet-maui

| Requested task or specific evidence | Skill |
|---|---|
| dotnet maui doctor | [dotnet-maui-doctor](plugins/dotnet-maui/skills/dotnet-maui-doctor/SKILL.md) |
| maui app lifecycle | [maui-app-lifecycle](plugins/dotnet-maui/skills/maui-app-lifecycle/SKILL.md) |
| maui collectionview | [maui-collectionview](plugins/dotnet-maui/skills/maui-collectionview/SKILL.md) |
| maui data binding | [maui-data-binding](plugins/dotnet-maui/skills/maui-data-binding/SKILL.md) |
| maui dependency injection | [maui-dependency-injection](plugins/dotnet-maui/skills/maui-dependency-injection/SKILL.md) |
| maui safe area | [maui-safe-area](plugins/dotnet-maui/skills/maui-safe-area/SKILL.md) |
| maui shell navigation | [maui-shell-navigation](plugins/dotnet-maui/skills/maui-shell-navigation/SKILL.md) |
| maui theming | [maui-theming](plugins/dotnet-maui/skills/maui-theming/SKILL.md) |

## dotnet-winforms

| Requested task or specific evidence | Skill |
|---|---|
| UseWindowsForms=true; UseWPF alone is not WinForms | [winforms-expert](plugins/dotnet-winforms/skills/winforms-expert/SKILL.md) |

## dotnet-template-engine

| Requested task or specific evidence | Skill |
|---|---|
| template authoring | [template-authoring](plugins/dotnet-template-engine/skills/template-authoring/SKILL.md) |
| template comparison | [template-comparison](plugins/dotnet-template-engine/skills/template-comparison/SKILL.md) |
| template discovery | [template-discovery](plugins/dotnet-template-engine/skills/template-discovery/SKILL.md) |
| template instantiation | [template-instantiation](plugins/dotnet-template-engine/skills/template-instantiation/SKILL.md) |
| template smart defaults | [template-smart-defaults](plugins/dotnet-template-engine/skills/template-smart-defaults/SKILL.md) |
| template validation | [template-validation](plugins/dotnet-template-engine/skills/template-validation/SKILL.md) |

## dotnet-advanced

| Requested task or specific evidence | Skill |
|---|---|
| Explicit NuGet trusted publishing task; PackageReference alone insufficient | [nuget-trusted-publishing](plugins/dotnet-advanced/skills/nuget-trusted-publishing/SKILL.md) |
| High-throughput .NET 11 runtime patterns: zero-allocation Span<T>/Memory<T>, bounded stackalloc, ArrayPool<T>/MemoryPool<T>, SIMD/vectorization, Native AOT readiness, ZstandardStream, System.IO.Pipelines | [dotnet-advanced-runtime-patterns](local-skills/dotnet-advanced-runtime-patterns/SKILL.md) |
| csharp scripts | [csharp-scripts](plugins/dotnet-advanced/skills/csharp-scripts/SKILL.md) |
| dotnet pinvoke | [dotnet-pinvoke](plugins/dotnet-advanced/skills/dotnet-pinvoke/SKILL.md) |
| vectorization | [vectorization](plugins/dotnet-advanced/skills/vectorization/SKILL.md) |
