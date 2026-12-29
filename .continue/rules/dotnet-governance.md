---
name: AgentGovernance Dynamic Skill Checklist
description: Dynamic skill discovery and interactive skill selection checklist for AgentGovernance (.NET 11 & C# 15)
alwaysApply: true
---

# AgentGovernance — Dynamic Skill Discovery & Interactive Checklist (VS Code Continue)

Follow `AGENTS.md` in the `AgentGovernance` (`dotnet-agent-governance`) repository:

1. **Live Repo Scan & Mandatory `Shared.Foundation` Lock (No Hardcoded Lists):**
   Before proposing or applying skills on any `.NET` project start, creation, migration, edit, or review, inspect the **`AgentGovernance`** folder in the workspace (`skills/**/SKILL.md`, `local-skills/**/SKILL.md`, `plugins/**/skills/**/SKILL.md`, and `plugin.json` manifests) to read the actual `name`, `title`, one-line `description`, `alwaysApply`, and trigger metadata of every available skill. Automatically lock **`shared-foundation-governance`** (`alwaysApply: true`) at `#1` as `[x]` `*(Mandatory — Required)*`.
2. **Interactive Skill Selection Checklist Gate & Conflict Precedence:**
   Match the user's prompt intent against remaining skills, pre-mark (`[x]`) direct optional matches as `*(Recommended)*`, list supporting skills as `[ ]`, and display the checklist. Label each item with its frontmatter `title` (if missing, Title Case the `name` with `.NET`, `C#`, `ASP.NET Core`, `EF Core`, `MSBuild`, `NuGet` and acronym casing); never show a raw slug as the label:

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
   > - Reply **`Update`** or **`Update and proceed`** (or **`Update: 2, 3`**) to preview Microsoft skill changes only. Applying a revision and resuming work require separate approvals.
   > - Reply with **specific numbers, titles or slugs** (e.g., `2, 4`) to customize optional skills (mandatory skills remain locked and enforced).
   > - Reply **`All`** to apply every listed skill, **`None`** to skip optional skills only (mandatory `shared-foundation-governance` remains enforced), or **`Cancel`** to abort.

3. **Execution, Precedence & Enforcement:**
   - Do **not** modify project files, run migrations, or apply refactorings until the user responds to the checklist.
   - **Update requests:** Preserve context. Run only the Microsoft sync preview with --dry-run. Show the resolved SHA and changes, then stop. Require explicit approval of that SHA before applying with --ref. Rebuild the checklist and wait for fresh selection before resuming.
   - Read the full `SKILL.md` (and any referenced supplementary files) for mandatory **`shared-foundation-governance`** plus any optional skills selected by number, title or slug. If the user replies **`None`**, skip optional skills only while keeping `shared-foundation-governance` active; if **`Cancel`** / **`Stop`**, abort without edits.
   - **Conflict Resolution Rule:** Original `Shared.Foundation` architectural rules (`IUnitOfWork`, `IGenericRepository<T>`, zero direct `DbContext` in `Application`/`API`, `IRawSqlExecutor`, `GlobalExceptionMiddleware`, unified `AddSharedFoundation`) strictly override conflicting generic patterns while using `.NET 11` / `C# 15` syntax and optimizations.
   - End the task with an **"Applied Governance Skills"** confirmation block listing **Shared Foundation Governance** (`shared-foundation-governance`) *(Mandatory)* and any applied optional skills (by title and slug) with key rules/optimizations applied from each.

Require host sandboxing and read-only governance. Follow governance/external-skills.md. Skip unreviewed revisions. Never auto-run helpers, hooks or installs.
