# AgentGovernance

AgentGovernance helps teams choose which guidance an AI assistant uses for a task. You can plan a feature, review code, explore a repository, design a frontend or prepare a document **without a .NET project**. The assistant matches your request and project type to a registry of opt-in skills and asks before loading a match.

For **.NET projects**, an additional checklist runs first. It combines [dotnet/skills](https://github.com/dotnet/skills) with local enterprise guidance and a mandatory Shared.Foundation baseline.

This is an independent collection of instructions, plugins and maintenance tools, not a Microsoft product or a runtime policy engine. The assistant must load the policy and honor it. Installing a plugin makes skills discoverable; it does not activate them or grant consent.

[Benefits](#benefits) | [Repository diagram](#repository-structure) | [System flow diagram](#system-architecture-and-flow) | [Quick start](#quick-start) | [Example tasks](#example-tasks) | [Host setup](#host-setup) | [Maintenance](#maintenance)

## Benefits

| For | Benefit | How it helps in practice |
| --- | --- | --- |
| Teams | One workflow across stacks | Use the same selection process for a frontend critique, a Python code review or an architecture walkthrough without imposing .NET conventions on those projects. |
| Developers | Less repeated prompting | Define team conventions once in the target policy instead of explaining them in every chat. |
| Developers | More relevant guidance | Match the request against project metadata. A request to run one test need not bring in migration guidance. |
| Developers | Control before execution | Review recommendations, choose individual skills or cancel before the assistant runs commands or changes the target. |
| Developers | Smaller context and offline access | Read approved guidance from the checkout without a live lookup. Selective registration can reduce the metadata a host loads. |
| .NET architects | Consistent application boundaries | Shared.Foundation takes precedence when generic examples conflict with repository, transaction or error-handling rules. |
| Reviewers | Easier handoffs | Compare the proposed checklist with the final skills summary to see which conventions informed the work. |
| Teams | Repeatable onboarding | Reuse the same policy across editors and cloud sessions, check setup with a sample prompt and optionally pin a workstation SDK. |
| Teams | Focused modernization | Select API, testing, security, performance or upgrade guidance independently so a framework migration need not become a broad refactor. |
| Maintainers | Reproducible imports | Pin Microsoft skills to a commit, inspect hashes and transformations, and check for drift before publishing changes. |
| Maintainers | Protection for local work | Keep local skills separate from imports. Conflict checks, backups and recovery help protect reviewed changes during Microsoft sync. |
| Maintainers | Independent external updates | Review upstream changes and approve specific revisions separately from permission to use a skill. |
| Maintainers | Reviewable documentation changes | The Azure pipeline proposes updated Shared.Foundation guides in a PR without automatically changing the approved architecture rules. |

## What's included

| Component | What it gives your team |
| --- | --- |
| [Microsoft .NET skills](SKILL-INDEX.md) | 105 skills in 15 category plugins at the [pinned revision](upstream-skills.lock.json). Install only the categories your project needs, from ASP.NET Core and data access to diagnostics, testing and upgrades. |
| [Local enterprise plugin](local-skills/README.md) | Nine skills for .NET 11 and C# 15. Keep architecture, API, security, performance and design guidance separate from imported files so upstream refreshes preserve it. |
| [Target session policy](AGENTS.md) | A visible choice of skills before work and a record of what the assistant applied afterward. The same policy can travel with a project across clients. |
| [External registry](governance/external-skills-manifest.json) | 12 separately maintained collections included in a normal clone. Only matching entries are offered, with their own approval. These are not global plugins. |
| [Developer tools](tools/README.md) | Optional PowerShell setup for workstations and unattended VMs, including SDK version selection, installation scope and environment configuration. |

**Choose the right path.** For non-.NET work, use the [external registry](governance/external-skills-manifest.json) directly through the target policy. No Microsoft plugin, .NET SDK or Shared.Foundation dependency is required. For .NET work, skipping optional skills still leaves Shared.Foundation active. The policy does not install packages or migrate your project.

## Repository structure

[![Repository structure: policy and setup, skill collections, and maintenance tools](docs/repository-structure.svg)](docs/repository-structure.svg)

<details>
<summary>View editable Mermaid diagram</summary>

```mermaid
flowchart LR
  Root[AgentGovernance] --> Policy[Policy and integrations]
  Root --> Skills[Skill collections]
  Root --> Ops[Maintenance]
  Policy --> Rules["AGENTS.md and host instructions"]
  Policy --> Registry["governance/ · external routing"]
  Policy --> Setup["docs/ and examples/ · host setup"]
  Skills --> Imported["plugins/ · Microsoft .NET"]
  Skills --> Local["local-skills/ · enterprise rules"]
  Skills --> External["external-skills/ · opt-in only"]
  Ops --> Scripts["scripts/ · catalog and sync"]
  Ops --> Tools["tools/ · SDK setup"]
  Ops --> Pipeline["azure-pipelines/ · foundation docs"]
  Ops --> Tests["tests/ · offline checks"]
```

</details>

## Quick start

You can read the checked-in skills offline without Node.js or a .NET SDK. For a first local session, use a trusted checkout and a disposable target project. These steps are for the person setting up the workspace.

1. Place the two checkouts side by side as shown below. The [workspace](dotnet-workspace.code-workspace) expects `../TargetApplication` relative to this repository. Adjust that path and the governance root in your instructions if your folders have different names.

   ```text
   development/
     dotnet-agent-governance/    this checkout
     TargetApplication/          the project to work on
   ```

2. Follow the [target bootstrap](examples/bootstrap.md). Merge the text of [AGENTS.md](AGENTS.md) into the instruction file your assistant loads **in the target**. Preserve existing rules, resolve conflicts and declare `../dotnet-agent-governance` as the governance root relative to the target. Record the reviewed governance commit for future upgrades.
3. For cross-stack tasks, make the external policy and registry readable. Do not link or register the external collections globally. For .NET skills, choose direct reads after selection, individual links or selected plugins. The bootstrap includes Bash symlink and PowerShell junction examples.
4. Start a fresh chat in the target. In VS Code, run `code dotnet-workspace.code-workspace` from this checkout and explicitly select **Target application**. Confirm the target instructions loaded, then try a prompt that describes your project and task:

> **Frontend:** This is an existing React checkout page. Critique its visual hierarchy.

> **.NET:** Run only the OrderServiceTests in the .NET test project and explain any failures.

**Expected first response:** a skills checklist, or a question if the target or project evidence is unclear. The assistant should wait before running tests, reading implementation files or editing anything. Reply `Cancel` to finish this check without execution. If work starts immediately, check the target instructions before using the setup on a real task.

## Example tasks

### Across stacks

These examples cover all 12 registered collections. Each match depends on both the task and the project or deliverable. Approval covers the specific registered entry, not an entire collection.

| Task and context | Example request | Possible match |
| --- | --- | --- |
| Feature specification | “Write an implementation plan for this approved export feature.” | Superpowers |
| Proposed requirements | “Stress-test this subscription plan for missing edge cases.” | Matt Pocock Skills |
| Agent configuration | “Review how this agent workflow coordinates tools and approvals.” | ECC |
| Proposed patch | “Check whether this Python patch changes more than necessary.” | Andrej Karpathy Skills |
| Document deliverable | “Generate a PDF from these release notes.” | Anthropic Skills |
| Overcomplicated implementation | “Simplify the redundant layers in this Java service.” | Ponytail |
| Frontend design | “Redesign the signup flow for this web app.” | UI/UX Pro Max |
| Related source modules | “Build a dependency graph of these Go packages.” | Graphify |
| Technical communication | “Use compressed technical wording for this status update.” | Caveman |
| Application changes | “Review the engineering quality of these API changes.” | Addy Agent Skills |
| Multi-module repository | “Explain the architecture and responsibilities of these modules.” | Understand Anything |
| Existing frontend | “Critique the visual hierarchy of this checkout page.” | Impeccable |

### .NET projects

| In a project with... | Try asking... | Why the guidance matters |
| --- | --- | --- |
| An ASP.NET Core API | “Add a paged orders endpoint with validation and document its error responses.” | Combine HTTP and OpenAPI conventions with the application's data-access and exception boundaries. |
| EF Core and Shared.Foundation | “Review the order summary query for unnecessary round trips.” | Assess query shape and projections while keeping direct `DbContext` access out of Application and API. |
| A service with high allocations | “Help me measure allocations in the import worker before changing it.” | Choose diagnostics first, then use runtime and C# performance guidance for measured bottlenecks. |
| A test project | “Move this suite to Microsoft.Testing.Platform and verify the CI filters.” | Distinguish a platform migration from simply choosing the right command to run tests. |
| An older target framework | “Plan the .NET 11 upgrade and identify which C# changes can wait.” | Separate SDK, package and compatibility work from optional syntax refactoring. |

The [routing index](SKILL-INDEX.md) also covers AI integration, Blazor, MAUI, WinForms, MSBuild, NuGet and template authoring. Use it to find skill directories and invocation restrictions. The distribution does not provision upstream agents, MCP servers, language servers or host workflows.

## System architecture and flow

Only .NET work goes through the local checklist. Both paths check the external registry. Without a match, no external skill is offered or loaded.

[![Non-.NET tasks go straight to external matching. .NET tasks require local selection first.](docs/system-flow.svg)](docs/system-flow.svg)

<details>
<summary>View editable Mermaid diagram</summary>

```mermaid
flowchart TD
  Request[User request in the target host] --> Match[Match task and project metadata]
  Policy[Target policy] --> Match
  Match --> Stack{.NET task?}
  Stack -->|Yes| Local{Approve .NET checklist?}
  Catalog[.NET skill catalog] --> Local
  Stack -->|No| Route{External match?}
  Local -->|Cancel| Halt[Stop without target work]
  Local -->|Proceed with Shared.Foundation| Route
  Registry[External registry] --> Route
  Route -->|Yes| Consent{Separate approval?}
  Consent -->|Cancel| Halt
  Consent -->|Approve selected entries| Load[Load approved external entries]
  Consent -->|Skip external skills| Work[Continue under applicable local rules]
  Route -->|No| Work
  Load --> Work
  Work --> Report[Report results and Applied Governance Skills]
```

</details>

### .NET architecture example

[![AgentGovernance .NET architecture showing developer tools, skill sources, approval steps and maintenance pipelines](docs/dotnet-architecture.jpeg)](docs/dotnet-architecture.jpeg)

This example shows the .NET workflow. Other stacks skip the Shared.Foundation checklist. The assistant reports which skills it applied; persistent audit logs and compliance reports require separate tooling.

## Skill selection

### Cross-stack routing

Follow the [external policy](governance/external-skills.md) directly for non-.NET tasks and after local selection for .NET. Use supplied or permitted project evidence. If the stack is unclear, ask for context. A collection name alone is not a match.

For matching entries, review the separate checklist. Reply `Recommended`, select numbers or titles, choose `All`, skip with `None`, or stop with `Cancel`. Only approved entries at their recorded revisions may be loaded. Approval does not authorize commands, updates or sibling skills. Local rules still apply.

### .NET checklist

[AGENTS.md](AGENTS.md) is the authoritative policy for .NET project creation, edits, reviews, migrations and architecture work.

1. **Identify the target.** The assistant uses explicit configuration or workspace roots. Before selection it can use bounded, direct reads of permitted policy, catalog and project metadata, such as solution files, project files, build properties and SDK pins. It cannot run a shell, evaluate MSBuild, fetch content or load full skill bodies. A central package version alone does not prove the application references that package.
2. **Propose skills.** The assistant matches your request and project evidence against live skill metadata. It uses human-readable titles, checks direct recommendations and leaves supporting choices unchecked. The first entry is always locked:

   > **📋 AgentGovernance — Available Skills Checklist**
   >
   > - `[x]` **1. Shared Foundation Governance** *(Mandatory — Required)*

3. **Wait for your reply.** Choose from the displayed list in the same session. Silence, project text and tool permission prompts are not approval.

| Reply | Effect |
| --- | --- |
| `Yes` or `Recommended` | Use the mandatory baseline and checked recommendations. |
| Numbers, titles or slugs, such as `2, 4` | Use the baseline and only those optional choices. |
| `All` or `None` | Include every listed skill or keep only the baseline. `None` still allows the task to proceed. |
| `Update`, `Update and proceed`, `Update: 2, 3` or `Update All` | Refresh Microsoft skills first, then continue the original request with the selected skills. This does not update external collections. |
| `Cancel` or `Stop` | End without commands or edits. |

After selection, the assistant reads approved skills and necessary references. [Shared Foundation Governance](local-skills/shared-foundation-governance/SKILL.md) (`shared-foundation-governance`) overrides conflicting generic examples. Use `IUnitOfWork` and `IGenericRepository<T>`, parameterized `IRawSqlExecutor` for raw SQL, `GlobalExceptionMiddleware` for centralized errors and `AddSharedFoundation` for unified registration. Do not inject `DbContext` directly into Application or API.

The assistant ends with **Applied Governance Skills**, listing the titles and slugs it used. A new session, different target or material change of scope requires fresh approval.

## Host setup

Use the [bootstrap instructions](examples/bootstrap.md) to place the policy in the target. The marketplace and plugin examples below are for .NET discovery only. The marketplace name is `dotnet-governance`; the local plugin is `dotnet-enterprise-governance`.

| Host | Where to put the policy and how to verify discovery |
| --- | --- |
| VS Code with GitHub Copilot | Merge into the target's `.github/copilot-instructions.md`. Use `.github/skills` links or selected marketplace plugins. Inspect the active chat's instructions and Skills diagnostics. |
| Claude Code | Merge into the target's `CLAUDE.md` or append the policy at launch as below. Inspect `/memory` and `/skills`. |
| Codex CLI | Merge into the target's `AGENTS.md`. Use `.agents/skills` links or the local marketplace commands below. Inspect `/plugins` and `/skills`. |
| Cursor | Merge the policy and [Cursor rules](.cursorrules) into the target rules. Verify selected plugins in a client that supports Cursor marketplaces. |
| Continue or JetBrains Rider / Junie | Adapt the [Continue rules](.continue/rules/dotnet-governance.md) or [Junie guidelines](.junie/guidelines.md). Provide a readable governance root; native marketplace support is not assumed. |
| GitHub Copilot Cloud Agent | Commit the cloud policy and [setup workflow](examples/copilot-setup-steps.yml) as `.github/workflows/copilot-setup-steps.yml` on the target default branch. Set `GOVERNANCE_REPOSITORY` and `GOVERNANCE_COMMIT` to the governance repository and its published commit, not the Microsoft import pin. Verify setup logs and the `.governance` checkout. |

Example Claude Code launch from the target, using the sibling layout:

```bash
claude --add-dir ../dotnet-agent-governance \
  --append-system-prompt-file ../dotnet-agent-governance/AGENTS.md \
  --plugin-dir ../dotnet-agent-governance/local-skills \
  --plugin-dir ../dotnet-agent-governance/plugins/dotnet-advanced
```

Alternatively, for Codex CLI, register the marketplace from the target:

```bash
codex plugin marketplace add ../dotnet-agent-governance
codex plugin add dotnet-enterprise-governance@dotnet-governance
codex plugin add dotnet-advanced@dotnet-governance
```

**Host limits:** If the catalog is unavailable or the host cannot wait for a reply in the same session, stop without target work. An unattended cloud task may produce only a proposal. Use host permissions and sandboxing for hard restrictions. See [compatibility and acceptance checks](docs/compatibility.md) for client limitations and historical validation results.

## Maintenance

Run these commands from the governance checkout as a maintainer, not as agent startup steps. Use Node.js 22.14+ (the package declares a minimum of 20), npm and Git 2.34+ for development. Remote refreshes require Git network access; importing skills does not require a .NET SDK.

```bash
npm ci --ignore-scripts
npm run catalog -- --prompt "Refactor an ASP.NET Core controller to C# 15"
npm test
```

The [catalog CLI](scripts/catalog.mjs) previews .NET skill ranking, not external routing. Omit `--prompt` to list local skills or add `--json` for structured output. It does not inspect your application or approve work. Offline tests cover collection integrity, policy text, update conflicts, rollback and documentation sync. They do not prove a host will follow instructions.

For optional SDK provisioning, review the [setup parameters and side effects](tools/README.md) before running [Setup-DotNetEnvironment.ps1](tools/Setup-DotNetEnvironment.ps1). Use `-SdkVersion` to pin a version, `-Scope User` for a user installation or `-NonInteractive` for unattended setup. The script can change environment variables and shell startup configuration.

### Microsoft skills

Preview the latest revision, record the resolved SHA, then substitute that SHA for `<SHA>` below. Pinning avoids comparing against a moving branch.

| Operation | Bash | PowerShell |
| --- | --- | --- |
| Preview | `bash scripts/sync-upstream-skills.sh --dry-run` | `./scripts/sync-upstream-skills.ps1 -DryRun` |
| Apply revision | `bash scripts/sync-upstream-skills.sh --ref <SHA>` | `./scripts/sync-upstream-skills.ps1 -UpstreamRef <SHA>` |
| Check drift | `bash scripts/sync-upstream-skills.sh --ref <SHA> --check` | `./scripts/sync-upstream-skills.ps1 -UpstreamRef <SHA> -Check` |
| Recover interrupted publication | `bash scripts/sync-upstream-skills.sh --recover` | `./scripts/sync-upstream-skills.ps1 -Recover` |

Both wrappers call the [same importer](scripts/sync.mjs). Exit codes: `0` success (including previews with changes), `2` drift in check mode, `1` error or conflict. Check and preview use temporary storage without publishing files.

The [collection builder](scripts/collection.mjs) imports only allowlisted categories, validates metadata and links, adds display titles and generates plugin descriptors, marketplace catalogs and the routing index. The lock records the source revision, transformations, hashes and file modes. Keep custom skills in `local-skills/`; do not edit generated plugin files. Run tests and pinned checks, then review the lock, index, registrations, notices and changed skills together.

### External collections

Start with a read-only check. Review the proposed repositories, commit summaries and diff before separately approving any merge.

```bash
./scripts/update-skills.sh --check
```

After approval, run `./scripts/update-skills.sh --skill caveman` for that collection or `./scripts/update-skills.sh --all` for all approved changes. Enter the exact scoped confirmation the updater displays. If revisions change, review again. PowerShell accepts the same options via `pwsh -File scripts/update-skills.ps1`. `--repo` aliases `--skill`; `--dry-run` aliases `--check`.

Review and stage the changed directories and registry together. The updater does not stage or commit them. If a later update fails, earlier successful updates remain recorded. Inspect local changes and recheck before retrying.

### Shared.Foundation documentation

This workflow refreshes the usage guide, project overview and version stamp in the local skill's references. It does not upgrade the package or change the independently reviewed `foundation_version`. Preview from a sibling BuildingBlocks checkout using either command:

```bash
npm run sync:foundation-docs -- --source-root ../TAPS.BuildingBlocks --check
pwsh -File scripts/sync-shared-foundation-docs.ps1 -SourceRoot ../TAPS.BuildingBlocks -Check
```

Remove the check flag to copy changes locally. Neither command pushes. Use `--release-tag vX.Y.Z` or `-ReleaseTag vX.Y.Z` to verify the tag against the source version. A source snapshot is not proof of NuGet publication.

For automation, register the [Azure Pipelines YAML](azure-pipelines/sync-shared-foundation-docs.yml) from AgentGovernance after merging it and its scripts into `dev`. Set the default branch to `refs/heads/dev` and authorize `TAPS/TAPS.BuildingBlocks` in the same Azure DevOps organization. The pipeline watches the two guides and package project on `dev`, plus `v*` tags. Changes open or update a review PR from `docs/sync-shared-foundation-v<version>`; identical snapshots need no branch. The [publisher](scripts/publish-shared-foundation-docs.sh) does not merge the PR.

Give the project Build Service read access to the source and read, contribute, branch creation and PR contribution rights in governance. Use the job OAuth token, not a personal token. Keep reviewer policies in place. The agent needs PowerShell 7, Bash, Git and Azure CLI with the Azure DevOps extension. Check local tooling without provisioning the SDK with `./tools/Setup-DotNetEnvironment.ps1 -CheckFoundationDocsTools`.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No checklist | Verify the active target, its instruction file and the governance root. Restart in a fresh session. A plugin or second workspace folder alone is insufficient. |
| Duplicate or missing skills | Use one registration method, refresh cached plugins and disable the retired `governed-dotnet` aggregate. Repoint old links to `plugins/<category>/skills/<name>` using the index. |
| Microsoft sync reports a conflict | Preserve local work. Compare managed files with the lock and move customizations into a separate overlay before restoring a reviewed version. |
| Interrupted Microsoft sync | Inspect `.sync-transaction/` and use recovery before retrying. Do not delete the journal or backups. Avoid concurrent updates to a shared checkout from different machines. |

## Licensing

See the [local MIT license](LICENSE) and [upstream .NET license](licenses/upstream/LICENSE). External collections retain their own licenses and notices; review the relevant collection before redistributing it. This distribution is not endorsed by upstream.