# dotnet-agent-governance

A standalone, skills-only distribution of the .NET team's work, with a local target-session consent policy. This is not a Microsoft agent product. A skill being present, installed, discoverable, proposed and approved are five different things.

## Optional external skills

The 12 vendored directories under `external-skills/` are not global plugins. Keep overrides in [governance](governance/external-skills.md). Match the prompt and project using the [registry](governance/external-skills-manifest.json), then approve the named choice separately. For example, requesting a visual critique of an existing frontend can offer Impeccable. Microsoft `Update` remains independent.

An ordinary clone includes every implementation. Updates require Git and Node 20+. Check first, review the commits, then separately approve one repository or all pending updates.

```bash
./scripts/update-skills.sh --check
./scripts/update-skills.sh --repo caveman --dry-run
./scripts/update-skills.sh --repo caveman
./scripts/update-skills.sh --all
```

PowerShell: `pwsh -File scripts/update-skills.ps1 --check` accepts the same options. `--skill` aliases `--repo`; `--dry-run` aliases `--check`. No scope means all. Changed branches are fetched into temporary storage outside the workspace. Review up to ten commits and the diff summary. Only the exact scoped approval shown authorizes applying changes. The updater applies the upstream delta, leaves unrelated files alone, and records the approved revision and UTC timestamp. Review and stage the vendored changes and manifest together before the next update; the updater never stages or commits them.

On failure, inspect `git status`. Preserve local edits and reconcile any differences from the recorded revision before retrying. Earlier successful updates stay recorded. If interrupted, verify each directory against the registry and remove stale registry `.lock` or `.lock.tmp` files only after confirming no updater is active. Recheck before retrying.

## Start here

1. Place this checkout beside `TargetApplication/`. The workspace file lives **inside this repository**; `.` is governance, `../TargetApplication` is the application. Edit only the example target path if the application has another name.
2. The checked-in skills can be read without Node or a network connection. For synchronization/tests install Git 2.34+, Node 22.14+ and npm, then run `npm ci --ignore-scripts` here. Use Windows PowerShell 5.1+, PowerShell 7 or Bash 3.2+ (Git Bash on Windows; `dirname` and `pwd` required). Updates require HTTPS Git access and temporary disk space. No .NET SDK, GitHub token or elevated privileges required for importing.
3. Before opening a target chat, follow [the target bootstrap](examples/bootstrap.md). It preserves target instructions and places the gate where the host actually loads it. Installing the plugin alone does **not** load governance. No installer here automatically edits a target.

| Host | Setup after bootstrap | Verify in a fresh session |
|---|---|---|
| VS Code Copilot | `code dotnet-workspace.code-workspace` from here; use native target `.github/skills` links, or install `dotnet-enterprise-governance` and needed category plugins from your published marketplace in Agent Customizations | Select **Target application**, inspect Skills and instruction diagnostics; verify the **📋 AgentGovernance — Available Skills Checklist** gate before edits |
| Claude Code | From target: `claude --add-dir ../dotnet-agent-governance --append-system-prompt-file ../dotnet-agent-governance/AGENTS.md --plugin-dir ../dotnet-agent-governance/local-skills --plugin-dir ../dotnet-agent-governance/plugins/dotnet-advanced` | Inspect `/skills` and `/memory`; verify the **📋 AgentGovernance — Available Skills Checklist** prompt and selection flow |
| Codex CLI | From target: `codex plugin marketplace add ../dotnet-agent-governance`, then `codex plugin add dotnet-enterprise-governance@dotnet-governance` and `codex plugin add dotnet-advanced@dotnet-governance` | Launch in the bootstrapped target and inspect `/plugins` and `/skills` |
| Cursor | Merge [.cursorrules](.cursorrules) / [AGENTS.md](AGENTS.md) into target rules and register the published marketplace in a client supporting Cursor plugins (`dotnet-enterprise-governance`, `dotnet-advanced`, `dotnet-aspnetcore`) | Verify the plugin source and the **📋 AgentGovernance — Available Skills Checklist** pre-execution gate |
| Continue in VS Code or an assistant in Rider | Copy/merge [.continue/rules/dotnet-governance.md](.continue/rules/dotnet-governance.md) (Continue) or [.junie/guidelines.md](.junie/guidelines.md) (JetBrains Rider / Junie); scan `AgentGovernance` frontmatter and read selected skills after user confirmation | Native marketplace discovery is not assumed; stop if the assistant cannot honor the checklist gate |
| GitHub Copilot Cloud Agent | Publish a reviewed governance commit, commit the cloud policy and [setup workflow](examples/copilot-setup-steps.yml) to the target default branch; set the two variables in [bootstrap](examples/bootstrap.md) | Inspect preparation logs; verify the checklist proposal or fail-closed response before delegating any work |

See [compatibility and reproduction](docs/compatibility.md) for supported mechanisms, limits and tested versions. Avoid multiple registration methods in the same session.

## Interactive Skill-Selection Workflow & Mandatory `Shared.Foundation` Baseline

Whenever a user starts a `.NET` project or requests code edits, reviews, migrations, or architecture work, the agent follows the workflow defined in [AGENTS.md](AGENTS.md) (and helper CLI [scripts/catalog.mjs](scripts/catalog.mjs)):

1. **Dynamic Skill Discovery & Mandatory Lock (Live Repo Scan — No Hardcoded Lists):**
   - The agent scans the **`AgentGovernance`** (`dotnet-agent-governance`) repository (`skills/**/SKILL.md`, `local-skills/**/SKILL.md`, `plugins/**/skills/**/SKILL.md`, and `plugin.json` manifests) to read the actual `name`, human-readable `title`, concise one-line `description`, `alwaysApply`, and trigger metadata of every available skill without loading full skill bodies up front.
   - **`shared-foundation-governance`** (`alwaysApply: true`) is **automatically pinned at `#1` as `[x]` `*(Mandatory — Required)*`** on every `.NET` task and remains locked even when optional skills are customized or skipped via `None`.
   - **Conflict Resolution Rule:** Whenever a generic skill pattern conflicts with an original `SharedFoundation` (`Shared.Foundation`) v4.0.1 architectural rule (`IUnitOfWork`, `IGenericRepository<T>`, zero direct `DbContext` injection in `Application`/`API`, parameterized `IRawSqlExecutor` / `IQueryProvider`, `GlobalExceptionMiddleware`, unified `AddSharedFoundation`), the original `Shared.Foundation` rule strictly takes precedence while utilizing `.NET 11` / `C# 15` syntax and optimizations.
   - You can preview the live checklist from the terminal at any time:
     ```bash
     node scripts/catalog.mjs --prompt "Refactor this Web API controller to C# 15 and audit for SQL injection"
     ```
2. **Interactive Skill Selection Checklist Gate (Mandatory Before Work):**
   - The agent pins **`shared-foundation-governance`** at `#1` (`*(Mandatory — Required)*`), pre-marks (`[x]`) direct optional matches as `*(Recommended)*`, lists supporting skills as `[ ]`, labels every item with its frontmatter `title` (never a raw slug; if `title` is missing, the `name` is Title Cased with `.NET`, `C#`, `ASP.NET Core`, `EF Core`, `MSBuild`, `NuGet` and acronym casing), and pauses with:

   > **📋 AgentGovernance — Available Skills Checklist**
   > Based on your request, I scanned the **`AgentGovernance`** repository and found the following skills:
   >
   > - `[x]` **1. Shared Foundation Governance** *(Mandatory — Required)* — `<short description from SKILL.md>`
   > - `[x]` **2. {skill title}** *(Recommended)* — `<short description from SKILL.md>`
   > - `[ ]` **3. {skill title}** — `<short description from SKILL.md>`
   > - `[ ]` **4. {skill title}** — `<short description from SKILL.md>`
   >
   > **How would you like to proceed?**
   > - Reply **`Yes`** or **`Recommended`** to apply the mandatory (`[x]` Required) and pre-selected (`[x]` Recommended) skills.
   > - Reply **`Update`** or **`Update and proceed`** (or **`Update: 2, 3`**) to pull the latest skills from Microsoft (`dotnet/skills`) first and immediately proceed with your original request.
   > - Reply with **specific numbers, titles or slugs** (e.g., `2, 4`) to customize optional skills (mandatory skills remain locked and enforced).
   > - Reply **`All`** to apply every listed skill, **`None`** to skip optional skills only (mandatory `shared-foundation-governance` remains enforced), or **`Cancel`** to abort.

3. **Selective Execution, Optional Live Microsoft Sync & Completion Summary:**
   - **On `Yes` or `Recommended`:** Reads the full `SKILL.md` (and necessary references) for mandatory `shared-foundation-governance` plus the pre-selected (`[x]`) skills using the currently available catalog and applies their rules (`Shared.Foundation` takes precedence on conflicts).
   - **On `Update` or `Update and proceed` (or `Update: 2, 3` / `Update All`):** Preserves the user's original prompt context in memory, runs `./scripts/sync-upstream-skills.ps1` (or `bash scripts/sync-upstream-skills.sh`) to fetch the latest skills from Microsoft (`dotnet/skills`), loads mandatory `shared-foundation-governance` plus the selected `SKILL.md` files, and immediately executes the user's original request without asking the user to repeat what needs to be implemented.
   - **On specific numbers, titles or slugs (e.g., `2, 4`, `ASP.NET Core Web API Governance` or `dotnet-aspnetcore-webapi-governance`):** Reads and applies mandatory `shared-foundation-governance` **plus** only the user-specified optional skills.
   - **On `All`:** Reads and applies every skill listed in the displayed checklist.
   - **On `None`:** Skips optional skills only while **still loading and enforcing mandatory `shared-foundation-governance`** on `.NET` projects to preserve architectural and build integrity.
   - **On `Cancel` or `Stop`:** Aborts without making edits or running commands.
   - **Applied Governance Skills Summary:** Every completed task ends with an **"Applied Governance Skills"** confirmation block listing **Shared Foundation Governance** (`shared-foundation-governance`) *(Mandatory)* and any applied optional skills (by title and slug) with the key rules/optimizations applied from each. No approval carries to another session. [AGENTS.md](AGENTS.md) is the authoritative policy.

## Synchronization

### Shared.Foundation release documentation

Register [the sync pipeline](azure-pipelines/sync-shared-foundation-docs.yml) in Azure Pipelines using **Existing Azure Pipelines YAML file** in AgentGovernance. Merge the YAML and scripts into `dev` first and set the pipeline's default branch to `refs/heads/dev`. Both repositories must be Azure Repos Git in the same organization. Authorize the pipeline to use **TAPS/TAPS.BuildingBlocks** on its first run. A repository checkout alone does not register a pipeline.

The source resource watches `dev` changes to the two guides or package project, and `v*` tags. A manual run defaults to BuildingBlocks `dev`; a triggered run uses the triggering revision. The sync reads a literal `PackageVersion` (or `Version`) without executing the project and rejects a mismatched release tag. It compares the two guides and their version stamp with AgentGovernance `dev`. An unchanged run creates no branch. A change opens or updates `docs/sync-shared-foundation-v<version>` for review; it never completes the PR. Review changes to examples, links and dependencies against the skill's independently reviewed `foundation_version` before merging. These snapshots describe source revisions; the trigger does not verify publication to a NuGet feed.

Use a project-scoped Build Service identity. Grant it **Read** on BuildingBlocks and **Read**, **Contribute**, **Create branch**, and **Contribute to pull requests** on AgentGovernance (restrict writes to sync branches where possible). Keep normal reviewer policies on `dev`; force push, bypass and source write access are unnecessary. Permit the job's OAuth token, not a personal PAT. The hosted Ubuntu agent needs PowerShell 7, Bash, Git and Azure CLI with the `azure-devops` extension. Only the governance checkout persists Git credentials; the publishing step maps `System.AccessToken` to `AZURE_DEVOPS_EXT_PAT` for the CLI.

For a local preview or copy, use the desired BuildingBlocks checkout beside this repository. Neither command pushes or needs Azure credentials:

```powershell
./scripts/sync-shared-foundation-docs.ps1 -SourceRoot ../TAPS.BuildingBlocks -Check
./scripts/sync-shared-foundation-docs.ps1 -SourceRoot ../TAPS.BuildingBlocks
```

`-Check` reports pending filenames without writing. Override `-ProjectFile`, `-UserGuide` and `-Overview` for alternative paths relative to the source root; update pipeline path filters if source paths change. `-ReleaseTag vX.Y.Z` also verifies version agreement. To check local publication tooling without provisioning the SDK, run `./tools/Setup-DotNetEnvironment.ps1 -CheckFoundationDocsTools`. After pipeline registration, verify an unrelated source push is ignored and test both a watched-path update and a tag-only push. Retry a failed publish with the same source revision; inspect divergent branches rather than force-pushing them.

Only the 15 categories named in the import allowlist are distributed. Each must be published in the upstream GitHub marketplace and contain skills. Other categories are recorded under `additional` in the lock but are not installed. Use the metadata table at the top of the routing index to jump to a relevant category before selecting by task.

Run these maintainer commands in this checkout, or invoke the wrappers by absolute path from elsewhere:

| Operation | PowerShell | Bash |
|---|---|---|
| Preview latest and note resolved SHA | `./scripts/sync-upstream-skills.ps1 -DryRun` | `bash scripts/sync-upstream-skills.sh --dry-run` |
| Pin | `./scripts/sync-upstream-skills.ps1 -UpstreamRef <SHA>` | `bash scripts/sync-upstream-skills.sh --ref <SHA>` |
| Preview | append `-DryRun` | append `--dry-run` |
| CI drift check | append `-Check` | append `--check` |
| Interrupted publish | `./scripts/sync-upstream-skills.ps1 -Recover` | `bash scripts/sync-upstream-skills.sh --recover` |

`ref` may be a branch, tag or reachable commit. A single shallow filtered fetch resolves it to `FETCH_HEAD^{commit}` before sparse checkout; no upstream code runs. Both shells delegate to the same implementation. Exit 0 means success (also for preview with changes), 2 means drift in check mode, 1 means an error or conflict. Compare against the lock's `commit`, not an advancing branch, for reproducibility.

The engine stages bytes and validates names, YAML, supporting Markdown links, notices, plugin paths and collisions before publishing. The lock lists category, original location, destination, input skill hash, transformations, and output SHA-256/mode for every managed path. Case-folded destination collisions stop the update. A missing or empty required category is reported, not synthesized. Only previously managed files may be removed. Generated manifests and the index have no clock fields. File loss or edits, including a changed lock checksum, are conflicts, not permission to repair silently.

An OS-owned loopback listener serializes cooperating syncs on one workstation (not a cross-machine/shared-drive lock). Check and preview write only in the system temp directory. Apply journals verified backups on the destination volume and uses per-file atomic renames, with the lock published last. On failure it rolls back; readers should not consume the collection during an update. After a hard stop, inspect `.sync-transaction/` and run recovery before another update; don't delete a published journal or backups. An incomplete **pre-journal** directory contains no live changes; inspect it before removing. Irrecoverable hardware errors, forced process termination and external simultaneous edits are not transactions this tool can prevent. A forced kill may leave a `dotnet governance *` temporary directory; remove only after confirming the process has stopped.

## Layout and customization

```text
plugins/<category>/skills/<name>/   canonical upstream files and resources
plugins/<category>/                 host descriptors, version base, license, inventory
.agents/plugins/  .github/plugin/  .claude-plugin/  .cursor-plugin/   marketplace catalogs
AGENTS.md  CLAUDE.md  .github/copilot-instructions.md  small policy entry points
SKILL-INDEX.md  upstream-skills.lock.json              generated inventory
licenses/upstream/                upstream notices, paths preserved
scripts/  tests/                  importer, adapters and offline tests
tools/                            idempotent .NET 11 SDK & developer environment setup
docs/  examples/                  compatibility and target setup
dotnet-workspace.code-workspace   sibling workspace
```

Keep organization policy in the entry points or target instruction overlay. Put local skills under a separate `local-skills/` tree and expose chosen ones through native links. Do not edit imported bodies. Change routing signals or reviewed normalization rules in `scripts/collection.mjs`, then sync the pin, test and review the diff. New upstream metadata, unresolvable links or name collisions require review. Both descriptions' discriminators are a **local convention**. The rule preserves already conforming descriptions; otherwise it normalizes trigger/exclusion labels and supplies a scope exclusion if absent. `msbuild` has a reviewed shorter description. Every skill carries a human-readable `title` beside its `name` slug: local skills declare it directly, and imported skills receive the reviewed `displayTitles` entry (or an acronym-aware Title Case fallback) through the `display-title-v1` transformation, recorded per skill in the lock. Nested links that resolve only from the skill root are made file-relative. Four upstream skills retain host invocation flags. Relative cross-skill resources require their sibling skill to remain available. No `${SKILL_DIR}` expansion is assumed. The package does not install upstream agents, MCP servers, LSP services, or workflows; workflows needing those features require separate host provisioning.

The [local enterprise governance plugin](local-skills/README.md) (`dotnet-enterprise-governance`) provides nine local skills routed in [SKILL-INDEX.md](SKILL-INDEX.md) and published in all four host marketplaces:
- [Shared Foundation Governance](local-skills/shared-foundation-governance/SKILL.md) (`shared-foundation-governance`, `dotnet` section — **Mandatory / `alwaysApply: true` on all `.NET` project work**) — Preserves all `SharedFoundation` v4.0.1 (`net11.0`) Clean Architecture boundaries, `IUnitOfWork`, `IGenericRepository<T>`, `IUnitOfWorkFactory`, `IBulkInsertService`, `NoOpUnitOfWork`, parameterized `IRawSqlExecutor` / `IQueryProvider`, unified `AddSharedFoundation` licensing, MediatR 15 pipeline behaviors, `GlobalExceptionMiddleware`, MassTransit 8.5.12 `IMessageBus`, `AddBuildingBlocksSpatial` WGS 84 spatial value objects, Redis, Okta/SignalR, Aspose.Cells 23.5.0, and OpenAPI/ContractGate isolation—paired with `.NET 11` / `C# 15` modernization and strict precedence over conflicting generic patterns.
- [.NET 11 & C# 15 Enterprise Governance](local-skills/dotnet-csharp15-enterprise-governance/SKILL.md) (`dotnet-csharp15-enterprise-governance`, `dotnet` section) — .NET 11 and C# 15 language/runtime standards, paired .NET 10 -> .NET 11 examples, robustness/performance guardrails, CQRS, EF Core 11, Repository Pattern, Unit of Work, and AutoMapper.
- [C# 15 Modern Idioms](local-skills/csharp-15-modern-idioms/SKILL.md) (`csharp-15-modern-idioms`, `dotnet` section) — Focused C# 15 syntax & refactoring idioms: `union` types with exhaustive switches, `closed` hierarchies, `[with(...)]` collection expression arguments, extension indexers, labeled `break`/`continue`, primary constructors, `required` + `init`, `params ReadOnlySpan<T>`, and raw string literals.
- [C# 15 Safety & Performance](local-skills/csharp-15-safety-performance/SKILL.md) (`csharp-15-safety-performance`, `dotnet` section) — Narrow C# 15 `unsafe` scopes, zero-allocation `Span<T>` / `Memory<T>` / `ArrayPool<T>` / `SearchValues<T>` hot paths, `[LoggerMessage]` / `[JsonSerializable]` / `[GeneratedRegex]` source generation, `CancellationToken` propagation, and elimination of `.Result`/`.Wait()` and `async void`.
- [SOLID & Engineering Principles Guardrails](local-skills/engineering-principles-guardrails/SKILL.md) (`engineering-principles-guardrails`, `dotnet` section) — Measurable SOLID thresholds (SRP `<= 4` dependencies, OCP union/strategy dispatch, LSP, ISP `<= 5–7` methods, DIP), YAGNI, DRY vs. WET (Rule of Three), KISS (`<= 2` nesting levels, `<= 35–40` LOC), Composition over Inheritance, and Law of Demeter.
- [Design & Architecture Patterns](local-skills/design-and-architecture-patterns/SKILL.md) (`design-and-architecture-patterns`, `dotnet` section) — Clean/Hexagonal Architecture, CQRS read/write separation, Vertical Slices, tactical GoF selection matrix (Strategy, Decorator, Adapter, Chain of Responsibility, Factory/Builder, Domain Events), Transactional Outbox, Idempotency, and `AddStandardResilienceHandler` HTTP/gRPC resilience.
- [.NET Advanced Runtime Patterns](local-skills/dotnet-advanced-runtime-patterns/SKILL.md) (`dotnet-advanced-runtime-patterns`, `dotnet-advanced` section) — Zero-allocation `Span<T>` / `Memory<T>`, bounded `stackalloc`, `ArrayPool<T>` / `MemoryPool<T>`, SIMD/vectorization, and Native AOT readiness.
- [ASP.NET Core Web API Governance](local-skills/dotnet-aspnetcore-webapi-governance/SKILL.md) (`dotnet-aspnetcore-webapi-governance`, `dotnet-aspnetcore` section) — Minimal APIs & Controllers in .NET 11, OpenAPI 3.2 schemas, `AsyncValidationAttribute` / `IAsyncValidatableObject`, `IAsyncStartupValidator`, ProblemDetails, rate limiting, strict `IUnitOfWork` `DbContext` boundaries, and SignalR resilience.
- [.NET Security & Vulnerability Code Audit](local-skills/dotnet-security-code-audit/SKILL.md) (`dotnet-security-code-audit`, `dotnet` section) — OWASP Top 10 for .NET, SQL parameterization, safe polymorphic JSON, secret hygiene, SSRF prevention, authorization policies, `dotnet list package --vulnerable --include-transitive`, and `CAxxxx`/`Sxxxx` static security analyzers.

They remain outside the upstream lockfile so upstream syncs never overwrite them. For native discovery, install `dotnet-enterprise-governance` from the marketplace or link the directories into the target's skill folder as described in [the target bootstrap](examples/bootstrap.md). Discovery does not grant consent to activate them.

## Environment & SDK provisioning (`tools/`)

For developer workstation onboarding, unattended VM provisioning, or pre-migration checks when the `.NET 11` SDK is not yet installed, use [tools/Setup-DotNetEnvironment.ps1](tools/Setup-DotNetEnvironment.ps1) (see [tools/README.md](tools/README.md) for parameters and examples):

```powershell
# Install or verify .NET 11 GA SDK (auto-selects Machine scope if elevated, User scope otherwise)
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\Setup-DotNetEnvironment.ps1

# Pin an exact SDK version in unattended VM mode
powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File .\tools\Setup-DotNetEnvironment.ps1 -SdkVersion 11.0.100 -NonInteractive
```

## Validation and troubleshooting

**Upgrading from the aggregate:** uninstall or disable `governed-dotnet`, then install only the required categories. The old `.agents/skills/<name>/` maps to `plugins/<category>/skills/<name>/`; look up the exact category in [the index](SKILL-INDEX.md). Repoint existing junctions or symlinks before restarting the client. The target's own native discovery folders do not move. No flat compatibility copy is shipped.

For updates: preview the branch, record its resolved SHA, apply that SHA, run both pinned checks, then review the lock, index, packages and registrations before committing. `packagingRevision` records downstream packaging format changes separately from upstream plugin versions. Reinstall cached plugins when the packaging changes at the same upstream version.

Run `npm test` for offline collection integrity, resource/metadata failures, collision and rollback simulations, budget and consent-contract checks. Then run the pinned `--check` from each shell. For a release, review the lock, index, skill changes and notices together, bump cached plugin descriptor versions when publishing changes, and test registration in the intended clients. Unix modes are taken from the Git index. Windows lacks a POSIX executable bit: when publishing a future import with `100755` entries from Windows, stage those paths with `git update-index --chmod=+x -- <path>` after adding them; verify Git modes on a POSIX checkout. No imported file at the initial pin has mode `100755`.

- **Local modification/conflict:** back up any work, move custom files to a separate overlay and explicitly restore the reviewed managed version before retrying. Never discard changes to make sync pass.
- **Unknown ref/network failure:** verify Git access/ref and retry. A bad ref cannot publish anything. A server lacking partial clone may send extra objects; the checkout stays temporary.
- **Lock unavailable:** finish the other sync; a port collision also fails closed. Do not update the same network checkout from two machines.
- **Skill missing/duplicated:** check the target working directory, installed version, registration scope and policy. Restart or reload; remove duplicate registrations. Product install caches are not duplicate repository skill bodies.
- **No safe file reader, unclear target or no conversational Yes:** stop and ask for metadata/target, or return the proposal without execution. Permission prompts are not session approval.

License: [local MIT license](LICENSE); imported work is copyright .NET Foundation and Contributors and retains [its MIT notice](licenses/upstream/LICENSE). This distribution and its edits are not endorsed by upstream.