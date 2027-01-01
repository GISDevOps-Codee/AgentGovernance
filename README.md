# AgentGovernance

**Before your first push**, run `node scripts/publication-guard.mjs install` in each trusted clone. Standard mode is the default. Set `AGENT_GOVERNANCE_MODE=enterprise` in the trusted host to require independent skill reviews and separate update approvals. Both modes use the same publication checks.

Read [deployment and update controls](SECURITY.md) before enabling automation. SDK downloads require a trusted installer digest. See [setup parameters](tools/README.md).

**One governance layer and opt-in skill registry for AI coding assistants across every stack.**

AgentGovernance helps teams control which guidance an AI assistant loads for a task—covering **UI/UX design and critique**, **token management**, **minimal code changes**, **code simplification and optimization**, **requirement stress-testing and missing-context questions**, **architecture exploration**, **dependency graphing**, **document generation**, and **enterprise .NET development**.

The assistant matches your request and project type to a curated registry of opt-in skills, asks for missing context when something is unclear, and waits for your approval before loading skills, running commands, or editing files.

- **Repository:** [SyedBilal1/AgentGovernance](https://github.com/SyedBilal1/AgentGovernance)
- **Shared.Foundation (.NET Baseline):** [SyedBilal1/BuildingBlocks](https://github.com/SyedBilal1/BuildingBlocks) (`SharedFoundation v4.0.1`)

> **Important:** This is an independent collection of instructions, plugins, and maintenance tools—not a Microsoft product or a runtime policy engine. The assistant must load the policy and honor it. Installing a plugin makes skills discoverable; it does **not** activate them or grant consent.

---

[Key features](#key-features) | [Benefits](#benefits) | [What's included](#whats-included) | [The 12 registered external repositories](#the-12-registered-external-repositories) | [Shared.Foundation (BuildingBlocks)](#sharedfoundation-buildingblocks) | [Quick start](#quick-start) | [How skill selection works](#how-skill-selection-works) | [Host setup](#host-setup) | [Maintenance](#maintenance) | [Troubleshooting](#troubleshooting) | [Licensing](#licensing)

---

## Key features

Everything in one place for managing AI-assisted engineering across repositories and tech stacks:

- **Cross-stack routing without .NET lock-in:** Use the same approval workflow for frontend, Python, Go, Java, Rust, TypeScript, architecture, and document tasks—no .NET SDK, Microsoft plugin, or `Shared.Foundation` dependency required.
- **UI/UX design & visual polish:** Design new user flows and interfaces (`UI/UX Pro Max`) or critique and refine visual hierarchy in existing apps (`Impeccable`).
- **Token management & concise output:** Apply terse, compressed technical wording when explicitly requested to save context tokens (`Caveman`).
- **Less code & minimal diffs:** Guard against unnecessary edits and scope creep (`Andrej Karpathy Skills`) and simplify overengineered implementations (`Ponytail`).
- **Code quality & optimization:** Review application code quality (`Addy Agent Skills`), eliminate unnecessary layers, and—for .NET—pair diagnostics with runtime/C# performance guidance.
- **Clarifying questions & edge-case checks:** If requirements or project evidence are missing, the assistant prompts you before acting. For deeper review, `Matt Pocock Skills` actively questions assumptions and surfaces missing edge cases before implementation starts.
- **Planning & architecture discovery:** Turn approved specs into implementation plans (`Superpowers`), explain module responsibilities (`Understand Anything`), and map code relationships as dependency/knowledge graphs (`Graphify`).
- **Agent workflow & document tooling:** Review AI agent harnesses and approval flows (`ECC`), or generate Office/PDF deliverables (`Anthropic Skills`).
- **Enterprise .NET governance & Shared.Foundation:** For `.NET` projects, an additional checklist combines pinned `dotnet/skills` (105 skills in 15 plugins), 10 local `.NET 11` / `C# 15` enterprise skills, and a mandatory `Shared.Foundation` baseline backed by [BuildingBlocks](https://github.com/SyedBilal1/BuildingBlocks).
- **Explicit consent & auditability:** Every skill collection is opt-in (`never_auto_activate: true`). The assistant shows a checklist before work begins and ends with an **Applied Governance Skills** summary.

---

## QA for new and updated features

After an approved feature change, [Feature QA and Optional Work Item](local-skills/feature-qa/SKILL.md) writes a test plan in the target project, normally under `docs/qa/`. It maps acceptance criteria to repeatable checks and separates actual results from pending manual tests.

After showing the document, the assistant asks whether to create a linked ticket or user story for this feature.

- **Document only** is the default. No tracker is contacted.
- **Yes** or **All** at this separate prompt selects one linked item. The assistant uses the configured type or asks for a missing choice. It verifies the QA document URL before submission and checks the saved link afterward. A local-only file needs an approved shareable link before submission.
- **Document + Ticket/User Story** also creates one item through an authorized tracker integration. Specify the project and type, for example “Create a user story in Azure Boards project Orders.” The assistant returns the verified item link or explains what prevented creation.

Choosing all governance skills does not authorize ticket creation. The host assistant runs this workflow during feature work. The catalog CLI only previews skill selection.

## Benefits

| For | Benefit | How it helps in practice |
| --- | --- | --- |
| **Teams** | One workflow across stacks | Use the same selection process for a UI critique, Python patch review, architecture walkthrough, or `.NET` API task without forcing `.NET` rules onto non-`.NET` repos. |
| **Developers** | Less repeated prompting | Define conventions once in the target policy instead of repeating them in every chat. |
| **Developers** | Better token efficiency | Load only matching skills (instead of huge global rule sets) and optionally use `Caveman` for compressed technical output. |
| **Developers** | Cleaner, smaller changes | Catch scope creep (`Andrej Karpathy Skills`) and overengineering (`Ponytail`) before bloat lands in your PR. |
| **Developers** | Missing-detail protection | If a target, stack, or requirement is unclear, the assistant stops and asks rather than guessing. Stress-test specs with `Matt Pocock Skills`. |
| **Developers** | Control before execution | Review recommendations, choose individual skills, or reply `Cancel` before commands run or files change. |
| **Developers** | Offline-ready guidance | Read approved, checked-in guidance locally without live lookups or extra runtimes. |
| **.NET Architects** | Consistent boundaries | `Shared.Foundation` overrides generic examples whenever repository, transaction, raw SQL, or exception-handling rules conflict. |
| **Reviewers** | Clear handoffs | Compare the proposed checklist with the final **Applied Governance Skills** summary to see which rules shaped the change. |
| **Maintainers** | Reproducible syncs | Pin Microsoft skills to a commit SHA, inspect hashes and transforms, and check for drift before publishing. |
| **Maintainers** | Safe local overlays | Keep local `.NET` skills separate from upstream imports and review external repo updates independently. |
| **Maintainers** | PR-driven doc updates | Azure Pipelines proposes updated `Shared.Foundation` docs via PR without auto-merging architecture rule changes. |

---

## What's included

| Component | Location | What it gives your team |
| --- | --- | --- |
| **External skill registry** | `governance/external-skills-manifest.json` & `external-skills/` | **12 separately maintained cross-stack collections** vendored in a normal clone. They are opt-in and never registered as global plugins. |
| **Target session policy** | `AGENTS.md` | Presents a selectable checklist before work, prompts when context is missing, and reports what was applied afterward. |
| **Microsoft .NET skills** | `plugins/` & `upstream-skills.lock.json` | **105 skills across 15 category plugins** pinned to a specific revision of `dotnet/skills`. Install only the categories a project needs. |
| **Local enterprise plugin** | `local-skills/` | **10 local skills for .NET 11 and C# 15** kept isolated from upstream refreshes so custom rules stay protected. |
| **Host configs & examples** | `.agents/`, `.claude-plugin/`, `.continue/`, `.cursor-plugin/`, `.github/`, `.junie/`, `examples/` | Ready-to-adapt instructions and discovery wiring for VS Code/Copilot, Claude Code, Codex CLI, Cursor, Continue, and JetBrains Rider/Junie. |
| **Developer tools** | `tools/Setup-DotNetEnvironment.ps1` | Optional PowerShell provisioning for workstations and unattended VMs (SDK version pinning, scope, environment setup). |
| **Maintenance & sync** | `scripts/`, `tests/`, `azure-pipelines/` | Node.js catalog CLI, offline integrity tests, upstream Microsoft and external updaters, and automated `Shared.Foundation` doc-sync pipeline. |

> **Choose the right path:** For non-`.NET` work, use the external registry directly through `AGENTS.md`—no Microsoft plugin, `.NET` SDK, or `Shared.Foundation` dependency is required. For `.NET` work, skipping optional skills still leaves `Shared.Foundation` active.

---

## The 12 registered external repositories

Each entry in `governance/external-skills-manifest.json` is configured with `never_auto_activate: true`. Matching depends on both your request and the project/deliverable context. Approval applies only to the specific matched entry—not the entire collection.

| # | Collection | Source repo | Key focus | What it does | Example prompt / trigger | Entry path(s) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Superpowers** (`superpowers`) | [obra/superpowers](https://github.com/obra/superpowers) | Implementation planning | Turns an agreed feature specification into structured implementation steps. | *"Write an implementation plan for this approved export feature."* | `skills/writing-plans/SKILL.md` |
| 2 | **Matt Pocock Skills** (`mattpocock-skills`) | [mattpocock/skills](https://github.com/mattpocock/skills) | Clarifying questions & edge cases | Questions assumptions and prompts you about missing requirements and edge cases. | *"Stress-test this subscription plan for missing edge cases."* | `skills/productivity/grilling/SKILL.md` |
| 3 | **ECC** (`ecc`) | [affaan-m/ECC](https://github.com/affaan-m/ECC) | Agent workflow review | Reviews AI agent harness design, tool coordination, and approval flows. | *"Review how this agent workflow coordinates tools and approvals."* | `skills/agent-harness-construction/SKILL.md` |
| 4 | **Andrej Karpathy Skills** (`andrej-karpathy-skills`) | [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) | Less code / minimal diffs | Checks whether an implementation changes more than necessary. | *"Check whether this Python patch changes more than necessary."* | `skills/karpathy-guidelines/SKILL.md` |
| 5 | **Anthropic Skills** (`anthropic-skills`) | [anthropics/skills](https://github.com/anthropics/skills) | Document generation | Generates DOCX, PPTX, XLSX, or PDF deliverables in the requested format only. | *"Generate a PDF from these release notes."* | `skills/docx/SKILL.md`, `skills/pptx/SKILL.md`, `skills/xlsx/SKILL.md`, `skills/pdf/SKILL.md` |
| 6 | **Ponytail** (`ponytail`) | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | Code optimization & simplification | Spots overengineering and proposes a simpler implementation. | *"Simplify the redundant layers in this Java service."* | `skills/ponytail/SKILL.md` |
| 7 | **UI/UX Pro Max** (`ui-ux-pro-max`) | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | UI/UX design | Designs frontend interfaces, layouts, and interaction patterns. | *"Redesign the signup flow for this web app."* | `.claude/skills/ui-ux-pro-max/SKILL.md` |
| 8 | **Graphify** (`graphify`) | [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) (`v8`) | Dependency & knowledge graphs | Maps code relationships across modules as a graph. | *"Build a dependency graph of these Go packages."* | `governed/graphify/SKILL.md` |
| 9 | **Caveman** (`caveman`) | [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) | Token management | Uses compressed, terse technical wording when explicitly requested. | *"Use compressed technical wording for this status update."* | `skills/caveman/SKILL.md` |
| 10 | **Addy Agent Skills** (`addy-agent-skills`) | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | Engineering quality | Reviews application code for maintainability and engineering quality. | *"Review the engineering quality of these API changes."* | `skills/code-review-and-quality/SKILL.md` |
| 11 | **Understand Anything** (`understand-anything`) | [KnowifyLab/Understand-Anything](https://github.com/KnowifyLab/Understand-Anything) | Architecture walkthrough | Explains multi-module repository architecture and responsibilities. | *"Explain the architecture and responsibilities of these modules."* | `understand-anything-plugin/skills/understand-explain/SKILL.md` |
| 12 | **Impeccable** (`impeccable`) | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | UI/UX critique & polish | Critiques and refines frontend visual design and hierarchy. | *"Critique the visual hierarchy of this checkout page."* | `.agents/skills/impeccable/SKILL.md` |

---

## Shared.Foundation (BuildingBlocks)

For `.NET` projects, AgentGovernance enforces a mandatory **Shared Foundation Governance** (`shared-foundation-governance`) baseline powered by **[SyedBilal1/BuildingBlocks](https://github.com/SyedBilal1/BuildingBlocks)**.

- **Repository:** [https://github.com/SyedBilal1/BuildingBlocks](https://github.com/SyedBilal1/BuildingBlocks)
- **Package:** `SharedFoundation` **v4.0.1** targeting **`.NET 11` (`net11.0`)**
- **NuGet Feed (GitHub Packages):** `https://nuget.pkg.github.com/SyedBilal1/index.json`

### Core capabilities in `Shared.Foundation`

| Area | Key abstractions & components |
| --- | --- |
| **Clean Architecture** | Layered structure: `Domain` → `Application` → `Infrastructure` → `Extensions`, plus cross-cutting `Common` (`Result`, `PagedResult<T>`, exceptions, middleware). |
| **Repository & Unit of Work** | `IGenericRepository<T>`, `IUnitOfWork` (including `BulkInsert`), `IUnitOfWorkFactory` / `IUnitOfWorkScope`, `IUnitOfWorkTransaction`, and `NoOpUnitOfWork` for database-free services. |
| **Parameterized Raw SQL** | `IRawSqlExecutor`, centralized `IQueryProvider`, `RawSqlExecutionResult`, full UoW transaction integration, and `NoOpRawSqlExecutor`. |
| **EF Core Persistence** | `BaseDbContext` with automatic audit field tracking and soft-delete global query filters. Direct `DbContext` injection into Application or API layers is prohibited. |
| **Distributed Caching (Redis)** | `ICacheService`, `ICacheKeyBuilder`, `RedisCacheService` with multi-project namespacing, connection pooling, and HA (Sentinel/Cluster) support. |
| **Authentication & Authorization** | Optional ASP.NET Core Identity (`IIdentityService<TUser>`, `IdentityDbContextBase`), JWT (`IJwtTokenService`, `JwtOptions`), and Okta (`OktaOptions`, scope-based policies). |
| **SignalR Real-Time** | `BaseNotificationHub`, `IPresenceTracker` / `PresenceTracker`, InMemory/Azure SignalR/Redis backplane scale-out, and WebSocket query-string token extraction. |
| **CQRS & MediatR** | `ICommand`, `ICommand<T>`, `IQuery<T>`, handlers, `ISkipTransaction`, and pipeline behaviors (`LoggingBehavior`, `CachingBehavior`, `ValidationBehavior`, `TransactionBehavior`). |
| **Message Bus (MassTransit)** | `IMessageBus`, `IIntegrationEvent`, `IntegrationEvent`, `MassTransitMessageBus`, supporting Azure Service Bus and InMemory testing. |
| **Error Handling & CORS** | `GlobalExceptionMiddleware`, typed domain/application exceptions, and environment-aware `CorsSettings` compatible with SignalR. |
| **Mapping & Excel** | `BaseAutoMapperProfile` (AutoMapper 17 on .NET 11) and licensed Aspose.Cells support (`IExcelService` / `AsposeExcelService`). |
| **Script Execution** | Runtime-agnostic `IScriptExecutor`, `IScriptCatalog`, request/result DTOs, `NoOpScriptExecutor`, `InMemoryScriptCatalog`, and script exceptions. |
| **Spatial / GIS** | NetTopologySuite + ProjNET WGS 84 (`SRID 4326`) value objects (`GeoPoint`, `GeoPolygon`, `BoundingBox`), `ISpatialService`, WKT/GeoJSON serialization, EF Core converters, and `AddBuildingBlocksSpatial`. |

### Additional `.NET` example tasks

| In a project with... | Try asking... | Why it helps |
| --- | --- | --- |
| **ASP.NET Core API** | *"Add a paged orders endpoint with validation and document its error responses."* | Combines HTTP/OpenAPI guidance with `Shared.Foundation` data-access and exception boundaries. |
| **EF Core + Shared.Foundation** | *"Review the order summary query for unnecessary round trips."* | Evaluates projections and query shape while keeping `DbContext` out of Application and API. |
| **High-allocation service** | *"Measure allocations in the import worker before changing it."* | Selects diagnostics first, then performance guidance only for measured bottlenecks. |
| **Test suite** | *"Move this suite to Microsoft.Testing.Platform and verify CI filters."* | Separates platform migration from running individual tests. |
| **Older target framework** | *"Plan the .NET 11 upgrade and identify which C# changes can wait."* | Splits SDK/package compatibility from optional syntax refactors. |

---

## Quick start

You can read checked-in skills offline without Node.js or a `.NET` SDK. For a first local session, use a trusted checkout and a disposable target project.

1. **Place both checkouts side by side** (adjust paths in your instructions if your folder names differ):

   ```text
   development/
     AgentGovernance/      # this checkout
     TargetApplication/    # the project you are working on
   ```

2. **Bootstrap the target repository:** Merge `AGENTS.md` into the instruction file your AI assistant loads in the target repo. Preserve existing rules, resolve conflicts, declare `../AgentGovernance` as the governance root relative to the target, and record the reviewed commit SHA for future upgrades.

3. **Configure discovery:**
   - **Cross-stack tasks:** Keep the external policy and registry readable from the target. Do **not** register `external-skills/` globally.
   - **.NET tasks:** Use direct reads after selection, individual links (Bash symlinks / PowerShell junctions), or selected category plugins.

4. **Verify in a fresh chat:** Open the target project (in VS Code, you can run `code dotnet-workspace.code-workspace` and select the target) and test with a prompt such as:

   - **UI/UX:** `This is an existing React checkout page. Critique its visual hierarchy.`
   - **Less code:** `Check whether this Python patch changes more than necessary.`
   - **Requirements:** `Stress-test this subscription plan for missing edge cases.`
   - **.NET:** `Run only OrderServiceTests in the .NET test project and explain any failures.`

   **Expected first response:** A skills checklist—or a clarifying question if the target, stack, or project evidence is unclear. The assistant should wait before running commands, reading implementation files, or editing code. Reply `Cancel` to verify without executing anything.

---

## How skill selection works

### Cross-stack flow (all repositories)

1. The assistant checks supplied or permitted project evidence. If the stack or goal is ambiguous, it **asks you** for the missing context before proposing skills.
2. Matching entries from `governance/external-skills-manifest.json` are shown in a checklist. If nothing matches, no external skill is offered or loaded.
3. Only the exact approved entries at their recorded revisions may be loaded. Approval does **not** authorize commands, updates, or sibling skills.

### .NET checklist flow (runs first for `.NET` projects)

1. **Identify the target:** Uses bounded, direct reads of permitted metadata (`.sln`, `.props`, `.csproj`, SDK pins). Cannot run a shell, evaluate MSBuild, fetch content, or load full skill bodies before approval.
2. **Propose skills:** Presents human-readable titles with recommended options checked and supporting options unchecked. Item #1 is always locked:

   ```text
   📋 AgentGovernance — Available Skills Checklist
   1. [x] Shared Foundation Governance (Mandatory — Required)
   ```

3. **Wait for your reply:**

   | Reply | Effect |
   | --- | --- |
   | `Yes` or `Recommended` | Load mandatory baseline (for `.NET`) and checked recommendations. |
   | Numbers, titles, or slugs (e.g., `2, 4`) | Load baseline (for `.NET`) plus only the specified optional choices. |
   | `All` or `None` | Include every listed skill, or proceed with only the baseline (`.NET`) / no optional skills. |
   | `Update`, `Update and proceed`, `Update: 2, 3`, `Update All` | Standard updates and resumes the original selection. Enterprise previews only and requires a reviewed SHA and fresh selection. |
   | `Cancel` or `Stop` | End without running commands or making edits. |

4. **Report applied skills:** After execution, the assistant ends with **Applied Governance Skills**, listing the titles and slugs used. A new session, different target, or material scope change requires fresh approval.

---

## Host setup

| Host | Where to place the policy and verify discovery |
| --- | --- |
| **VS Code (GitHub Copilot)** | Merge into the target's `.github/copilot-instructions.md`. Use `.github/skills` links or selected plugins. Check active chat instructions and Skills diagnostics. |
| **Claude Code** | Merge into the target's `CLAUDE.md` or append at launch (example below). Inspect `/memory` and `/skills`. |
| **Codex CLI** | Merge into the target's `AGENTS.md`. Use `.agents/skills` links or marketplace commands below. Inspect `/plugins` and `/skills`. |
| **Cursor** | Merge into the target's Cursor rules (`.cursorrules` / plugin config). Verify selected plugins in a supported client. |
| **Continue / JetBrains Rider (Junie)** | Adapt `.continue/rules` or `.junie` guidelines with a readable governance root; native marketplace support is not assumed. |
| **GitHub Copilot Cloud Agent** | Commit `.github/workflows/copilot-setup-steps.yml` on the target default branch. Set `GOVERNANCE_REPOSITORY` and `GOVERNANCE_COMMIT` to the governance repo and its published commit (not the Microsoft import pin). |

**Claude Code example (sibling checkout layout):**

```bash
claude --add-dir ../AgentGovernance \
  --append-system-prompt-file ../AgentGovernance/AGENTS.md \
  --plugin-dir ../AgentGovernance/local-skills \
  --plugin-dir ../AgentGovernance/plugins/dotnet-advanced
```

**Codex CLI example (`.NET` marketplace registration):**

```bash
codex plugin marketplace add ../AgentGovernance
codex plugin add dotnet-enterprise-governance@dotnet-governance
codex plugin add dotnet-advanced@dotnet-governance
```

> **Host limits:** If the catalog is unavailable or a host cannot pause for a reply in the same session, stop without modifying the target. Use host permissions and sandboxing for hard enforcement.

---

## Maintenance

Run maintainer commands from the `AgentGovernance` checkout (not as assistant startup steps). Recommended tooling: **Node.js 22.14+** (package minimum: 20), **npm**, and **Git 2.34+**.

```bash
npm ci --ignore-scripts
npm run catalog -- --prompt "Refactor an ASP.NET Core controller to C# 15"
npm test
```

The catalog CLI previews `.NET` skill ranking (not external routing). Omit `--prompt` to list local skills or add `--json` for structured output.

### Optional SDK provisioning

Review parameters before running `tools/Setup-DotNetEnvironment.ps1` (it can modify environment variables and shell startup files):
- `-SdkVersion` to pin a specific SDK version
- `-Scope User` for user-scoped installation
- `-NonInteractive` for unattended setup

### Syncing Microsoft `.NET` skills

Preview the latest revision, record the resolved SHA, and substitute it for `<SHA>`:

| Operation | Bash | PowerShell |
| --- | --- | --- |
| Preview | `bash scripts/sync-upstream-skills.sh --dry-run` | `./scripts/sync-upstream-skills.ps1 -DryRun` |
| Apply revision | `bash scripts/sync-upstream-skills.sh --ref <SHA>` | `./scripts/sync-upstream-skills.ps1 -UpstreamRef <SHA>` |
| Check drift | `bash scripts/sync-upstream-skills.sh --ref <SHA> --check` | `./scripts/sync-upstream-skills.ps1 -UpstreamRef <SHA> -Check` |
| Recover sync | `bash scripts/sync-upstream-skills.sh --recover` | `./scripts/sync-upstream-skills.ps1 -Recover` |

Exit codes: `0` success (including previews with changes), `2` drift detected in check mode, `1` error or conflict. Keep custom rules inside `local-skills/`; never edit generated files in `plugins/`.

### Updating the 12 external collections

Always start with a read-only check and review diffs before approving:

```bash
./scripts/update-skills.sh --check
./scripts/update-skills.sh --skill caveman   # update one collection
./scripts/update-skills.sh --all             # update all approved changes
```

PowerShell equivalent: `pwsh -File scripts/update-skills.ps1` (`--repo` aliases `--skill`; `--dry-run` aliases `--check`). The updater does not auto-stage or commit changes.

### Syncing `Shared.Foundation` documentation

Refresh the usage guide, project overview, and version stamp from a sibling [BuildingBlocks](https://github.com/SyedBilal1/BuildingBlocks) checkout (this does **not** upgrade the NuGet package or overwrite the independently reviewed `foundation_version`):

```bash
npm run sync:foundation-docs -- --source-root ../BuildingBlocks --check
pwsh -File scripts/sync-shared-foundation-docs.ps1 -SourceRoot ../BuildingBlocks -Check
```

Remove `--check` / `-Check` to copy changes locally. Use `--release-tag vX.Y.Z` / `-ReleaseTag vX.Y.Z` to verify the tag matches the source version. Automated PR proposals are configured via `azure-pipelines/sync-shared-foundation-docs.yml` (check local tooling with `./tools/Setup-DotNetEnvironment.ps1 -CheckFoundationDocsTools`).

---

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| **No checklist appears** | Confirm the active target, its instruction file, and the governance root path (`../AgentGovernance`). Restart in a fresh session. |
| **Duplicate or missing skills** | Use a single registration method, refresh cached plugins, and ensure any retired aggregate plugin is disabled. Repoint old links to `plugins/<category>/skills/<name>` via `SKILL-INDEX.md`. |
| **Microsoft sync conflict** | Preserve local edits. Compare managed files against `upstream-skills.lock.json` and move customizations to `local-skills/` before restoring a reviewed version. |
| **Interrupted Microsoft sync** | Inspect `.sync-transaction/` and run recovery before retrying. Do not delete the journal or backups. Avoid concurrent updates from multiple machines. |

---

## Licensing

See the local `LICENSE` (**MIT**) and upstream `.NET` notices in `licenses/upstream/`. Each of the 12 external collections retains its own license and notices—review the relevant collection before redistributing it. This distribution is not endorsed by Microsoft or upstream maintainers.
