---
name: graphify
description: Plan a dependency graph from approved local sources using a separately provisioned Graphify tool.
---

Use the approved project scope only. Confirm the reviewed version and isolated
environment with the user. Stop if either is unavailable. Never install packages,
modify system Python, or load another skill as a fallback. Do not clone remote
repositories, access provider keys or submit source to remote services.

Propose a local analysis with explicit input paths and a private output directory.
Before running anything, obtain separate approval of the exact executable, arguments,
read scope and output path. Require a host sandbox with network access disabled.
If these conditions cannot be met, stop and report the unmet prerequisite.
