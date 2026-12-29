# Security and deployment

## Before enabling a client

Mount governance content read-only. Limit write access to a disposable target and
deny network access by default. Keep production credentials, personal key files
and unrelated repositories out of the session. Require tool approval separately
for commands, writes and outbound connections. Enforce these restrictions in
the host or container. Markdown consent rules alone cannot enforce permissions.
Test cancellation and inspect the active hooks before opening private code.

## Reviewing third-party guidance

Use a separate trusted maintainer checkout with Node 20 or later. Run
`node scripts/review-external.mjs` to list eligible entry paths and content
digests. Review the actual file, its upstream source, revision and helper
requirements. Only an independent reviewer should create the approval file.
Store it outside the checkout in protected storage. A reviewer name is
metadata, so verify the file's origin through your normal review process.

Copy just approved rows to an array in that file and add the fields
`"reviewer": "reviewer name"` and `"scope": "read-only"` to each row.
Then run the following from the maintainer checkout.

    node scripts/review-external.mjs --export ../approved.json ../reviewed-guidance

Use a new output directory under a trusted parent. Share the exported Markdown
as read-only reference material. Do not mount the original third-party tree into
the agent session. The export excludes scripts, package manifests and hooks.
Do not execute commands from these documents without separate approval.
The CLI checks entry hashes and recorded revisions. It cannot authenticate
the reviewer or upstream content. Reapprove each change.

The Graphify entry is a repository-owned local wrapper. It requires a separately
provisioned isolated environment. The original upstream bootstrap remains
vendored for reproducible updates. Use only the registered wrapper.
Matt Pocock Skills now points directly to grilling. Loading any sibling requires
fresh review. Review helper requirements separately for Impeccable and
Understand Anything.

## Maintenance

Run updates only from the writable maintainer checkout. Start with
`node scripts/update-skills.mjs --check`. Inspect each binary-capable diff,
revision and patch digest. Treat the preview as untrusted data. Keep previews
private. Decline if output is incomplete or binary provenance is unknown.
The typed approval is scoped to the pending revisions. It does not grant
permission to run the updated skills.

For Microsoft updates, preview with `bash scripts/sync-upstream-skills.sh --dry-run`.
Review the upstream diff and listed file changes. Approve the full commit SHA
and apply with `--ref` only after review. Rebuild the checklist and request new
consent before continuing. See [installer settings](tools/README.md) for
independent SDK and credential provider script pins. Script hashes do not attest
to all downstream packages.

Generate a fresh inventory with
`node scripts/dependency-inventory.mjs > ../dependency-inventory.json`.
This lists supported manifests and lock files, including examples and fixtures,
and records npm declarations and install hooks. Review the inventory at each
release. Retain dated advisory reports from the relevant ecosystem scanners,
document exclusions, and check release provenance separately. The inventory
does not resolve all transitive packages or replace an advisory scan.

## Azure DevOps template

Replace YOUR_PROJECT/YOUR_FOUNDATION_REPOSITORY in the pipeline template
before enabling it. Confirm the full checkout contains origin/dev. Restrict
the job identity to reading the foundation repository and proposing changes
on documentation branches. Deny direct target branch writes and policy bypass.
Protect the pipeline YAML and scripts with independent review. Verify permissions
and token masking in an isolated run before connecting live repositories.
The job token is explicitly passed to the publishing step only. Server-side
permissions and branch policies must be configured by the administrator.

## Reporting

Use the repository's private security reporting channel if enabled, or contact
the maintainer privately. Include the commit, platform and redacted observations.
Do not publish credentials, private project content or raw logs.
