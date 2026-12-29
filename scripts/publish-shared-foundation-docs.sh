#!/usr/bin/env bash
set -euo pipefail
guard="$(cd -- "$(dirname -- "$0")" && pwd)/publication-guard.mjs"

directory=local-skills/shared-foundation-governance/references
files=("$directory/USAGE_GUIDE.md" "$directory/PROJECT_OVERVIEW.md" "$directory/version.yml")
changes=$(git status --porcelain -- "${files[@]}")
if [[ -z $changes ]]; then echo 'Documentation is current; no PR needed.'; exit 0; fi

branch="docs/sync-shared-foundation-v${DOCS_VERSION:?}"
target=dev
subject="chore(skills): sync Shared.Foundation v$DOCS_VERSION docs"
revision=$(git -C "${FOUNDATION_ROOT:?}" rev-parse HEAD)
git check-ref-format --branch "$branch" >/dev/null
base=$(git rev-parse HEAD)
[[ $base == "$(git rev-parse origin/$target)" ]] || { echo 'Expected checkout of target branch tip.' >&2; exit 1; }
git diff --cached --quiet || { echo 'Unexpected staged files.' >&2; exit 1; }
git add -- "${files[@]}"
if git diff --cached --quiet; then echo 'Documentation is current; no PR needed.'; exit 0; fi
changed_files=$(git diff --cached --name-only)
desired=$(git write-tree)
git restore --staged --worktree --source=HEAD -- "${files[@]}"
remote=$(git ls-remote --heads origin "refs/heads/$branch")
if [[ -n $remote ]]; then
  git fetch origin "refs/heads/$branch"
  tip=$(git rev-parse FETCH_HEAD)
  previous=$(git show -s --format='%(trailers:key=Foundation-Source,valueonly)' "$tip")
  [[ $(git show -s --format=%s "$tip") == "$subject" && $previous =~ ^[0-9a-f]{40}$ ]] || { echo 'Refusing to modify a non-sync branch.' >&2; exit 1; }
  git -C "$FOUNDATION_ROOT" merge-base --is-ancestor "$previous" "$revision" || { echo 'Stale or divergent Foundation revision.' >&2; exit 1; }
  git switch -c "$branch" "$tip"
  git -c user.name='Foundation docs sync' -c user.email='docs-sync@example.test' merge -m "$subject" -m "Foundation-Source: $previous" "$base"
else
  git switch -c "$branch" "$base"
fi
git restore --source="$desired" --staged --worktree -- "${files[@]}"
if ! git diff --cached --quiet; then
  git -c user.name='Foundation docs sync' -c user.email='docs-sync@example.test' commit -m "$subject" -m "Foundation-Source: $revision"
fi
node "$guard" range "$base" "$(git rev-parse HEAD)"
git push origin "HEAD:refs/heads/$branch"

context=(--organization "${SYSTEM_COLLECTIONURI:?}" --project "${SYSTEM_TEAMPROJECT:?}" --repository AgentGovernance)
find_pr() {
  az repos pr list "${context[@]}" --source-branch "$branch" --target-branch "$target" --status active --query '[0].pullRequestId' -o tsv
}
changed_summary=$(printf '%s' "$changed_files" | tr '\n' ', ' | sed 's/, $//')
description="Source: Shared.Foundation@$revision. Documentation: $DOCS_VERSION. Reviewed skill rules: ${REVIEWED_VERSION:?}. Changed files: $changed_summary. Review any difference before merging."
existing=$(find_pr)
if [[ -n $existing ]]; then
  az repos pr update --organization "$SYSTEM_COLLECTIONURI" --id "$existing" --description "$description" --query pullRequestId -o tsv
  exit 0
fi
az repos pr create "${context[@]}" --source-branch "$branch" --target-branch "$target" --title "$subject" \
  --description "$description" \
  --query pullRequestId -o tsv || { existing=$(find_pr); [[ -n $existing ]] || exit 1; echo "Active PR $existing"; }
