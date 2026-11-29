# Target bootstrap (maintainer action, not an agent startup step)

Choose a trusted governance revision. Never replace existing target instructions. Merge the **text** of governance [AGENTS.md](../AGENTS.md) (including the dynamic `AgentGovernance` skill scan, mandatory **`shared-foundation-governance`** lock + conflict precedence, **📋 AgentGovernance — Available Skills Checklist** gate, and **Applied Governance Skills** completion summary) into the target's applicable instruction file: `.github/copilot-instructions.md` for VS Code/cloud, `AGENTS.md` for Codex, [.cursorrules](../.cursorrules) for Cursor, [.continue/rules/dotnet-governance.md](../.continue/rules/dotnet-governance.md) for VS Code Continue, or [.junie/guidelines.md](../.junie/guidelines.md) / Rider AI Assistant instructions for JetBrains Rider. For Claude use the launcher in the README or merge the policy into target `CLAUDE.md`. Keep a note of the reviewed governance SHA; update the small policy on upgrade. Reconcile conflicting always-on target instructions first. For local sessions append: `Governance root: ../dotnet-agent-governance relative to the target root. Dynamically scan its skills/**/SKILL.md, local-skills/**/SKILL.md, plugins/**/skills/**/SKILL.md, and plugin.json manifests; canonical skill paths are relative to that root.` For cloud **instead** append: `Governance root: .governance inside this checkout. If its catalog is unavailable or interactive user selection is unavailable, stop without commands or work.` Do not leave this decision to workspace order.

For native local discovery, link skill directories into a target's `.github/skills` (Copilot), `.agents/skills` (Codex) or `.claude/skills` (Claude). Example from the target root, for linking mandatory `shared-foundation-governance` plus the eight specialist `.NET 11 / C# 15` enterprise governance skills and test runner support:

```bash
mkdir -p .github/skills
for s in shared-foundation-governance dotnet-csharp15-enterprise-governance csharp-15-modern-idioms csharp-15-safety-performance engineering-principles-guardrails design-and-architecture-patterns dotnet-advanced-runtime-patterns dotnet-aspnetcore-webapi-governance dotnet-security-code-audit; do
  ln -s "../../../dotnet-agent-governance/local-skills/$s" ".github/skills/$s"
done
ln -s ../../../dotnet-agent-governance/plugins/dotnet-test/skills/run-tests .github/skills/run-tests
```

```powershell
New-Item -ItemType Directory -Force .github/skills | Out-Null
foreach ($s in @('shared-foundation-governance','dotnet-csharp15-enterprise-governance','csharp-15-modern-idioms','csharp-15-safety-performance','engineering-principles-guardrails','design-and-architecture-patterns','dotnet-advanced-runtime-patterns','dotnet-aspnetcore-webapi-governance','dotnet-security-code-audit')) {
  New-Item -ItemType Junction -Path ".github/skills/$s" -Target (Resolve-Path "../dotnet-agent-governance/local-skills/$s").Path
}
New-Item -ItemType Junction -Path .github/skills/run-tests -Target (Resolve-Path ../dotnet-agent-governance/plugins/dotnet-test/skills/run-tests).Path
```

Both examples assume the sibling layout. Do not overwrite an existing entry; choose one discovery route, not native links plus a plugin. Add links for any companion skills an approved workflow needs, or read their resources explicitly after approval. Keep workstation junctions untracked. For stricter progressive disclosure, install **no** plugin or links: after consent the agent can read selected files directly, provided the governance root is readable. This is explicit reading, not native registration.

For Cloud Agent, commit the cloud policy and `examples/copilot-setup-steps.yml` as `.github/workflows/copilot-setup-steps.yml` on the **target default branch** before assigning tasks. Set Actions/agent-environment variables `GOVERNANCE_REPOSITORY=OWNER/dotnet-agent-governance` and `GOVERNANCE_COMMIT=<published governance commit SHA>` (not the upstream skills SHA). Use a public governance repository or explicitly provision a least-privilege read token for the second checkout only. Exclude `.governance/` and the generated skill links from commits. Configure the runner to permit the checkout. The setup job is trusted maintainer provisioning, not a pre-approval agent command. A failed setup step need not stop the agent; the already-committed policy must fail closed on missing governance. If the run cannot pause for a user reply **in that session**, return the proposal and do no target work. A new task, issue body, previous PR comment or fresh session is not an approval handoff.