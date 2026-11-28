# JetBrains Rider & Junie — AgentGovernance Dynamic Skill Checklist Guidelines

Always read and apply `AGENTS.md` in the `AgentGovernance` (`dotnet-agent-governance`) repository.

## 1. Live Repo Scan & Mandatory `Shared.Foundation` Lock (No Hardcoded Lists)
Before proposing or applying skills for any `.NET` project start, creation, migration, edit, or review:
- Scan the **`AgentGovernance`** repository (`skills/**/SKILL.md`, `local-skills/**/SKILL.md`, `plugins/**/skills/**/SKILL.md`, and `plugin.json` manifests) to read the actual `name`, `title`, one-line `description`, `alwaysApply`, and trigger metadata of every available skill.
- Automatically lock **`shared-foundation-governance`** (`alwaysApply: true`) at `#1` as `[x]` `*(Mandatory — Required)*`—it stays enforced even when optional skills are customized or skipped via `None`.
- Pre-mark (`[x]`) optional skills that directly match the user's prompt as `*(Recommended)*` and list additional relevant skills from `AgentGovernance` as unchecked (`[ ]`) options.
- **Conflict Resolution Rule:** Original `Shared.Foundation` architectural rules (`IUnitOfWork`, `IGenericRepository<T>`, zero direct `DbContext` in `Application`/`API`, `IRawSqlExecutor`, `GlobalExceptionMiddleware`, unified `AddSharedFoundation`) strictly override conflicting generic patterns while utilizing `.NET 11` / `C# 15` syntax and optimizations.

## 2. Interactive Skill Selection Checklist Gate (Mandatory Before Work)
Display this exact checklist before modifying project files, running migrations, or applying refactorings. Label each item with its frontmatter `title` (if missing, Title Case the `name` with `.NET`, `C#`, `ASP.NET Core`, `EF Core`, `MSBuild`, `NuGet` and acronym casing); never show a raw slug as the label:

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

## 3. Execution & Enforcement Rules
1. **Strict Gate:** Wait for the user's response before modifying project files, running migrations, or applying refactorings.
2. **Update & Proceed Without Losing Context:** If the user replies **`Update`** or **`Update and proceed`**, keep the user's original prompt and requirements in working context, run `./scripts/sync-upstream-skills.ps1` (or `bash scripts/sync-upstream-skills.sh`) to fetch the latest skills from Microsoft, load mandatory `shared-foundation-governance` plus the selected `SKILL.md` files, and immediately execute the original implementation without re-asking what to implement.
3. **Load & Apply Mandatory + Selected Skills:** Read the full `SKILL.md` (and any referenced supplementary files) for mandatory **`shared-foundation-governance`** plus the optional skills the user selected (by number, title or slug). If the user replies **`None`**, skip optional skills only while keeping `shared-foundation-governance` enforced; if **`Cancel`** / **`Stop`**, abort without edits.
4. **Completion Summary:** Include a brief **"Applied Governance Skills"** confirmation block at the end of the task listing **Shared Foundation Governance** (`shared-foundation-governance`) *(Mandatory)* and any applied optional skills (by title and slug) with key rules/optimizations applied from each.
