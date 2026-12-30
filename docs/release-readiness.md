# Preparing and verifying a source release

The archive contains the full tracked source, including third-party examples,
tools and test fixtures. It is not a minimal runtime or a security certification.
The CI job tests packaging only. It creates no tag, release or uploaded artifact.

## Maintainer review

1. Choose the exact reviewed commit on main. Record the full SHA and links to
   the successful governance, fixture, Swift and release checks for that revision.
2. Review CodeQL, Dependabot and secret scanning in the upstream Security tab.
   Record dates, scope and decisions privately. Separate shipped code from test
   fixtures. Hold the release for unreviewed alerts or unresolved release blockers.
   A successful scan means the analysis ran. Check the alerts separately.
3. Verify the latest CodeQL run lists Swift and completed its analysis. If absent,
   review the default setup language settings after the Xcode project is merged.
   A successful Swift build alone does not establish CodeQL coverage. Document
   any coverage gap explicitly before sharing a preview.
4. Complete [security sign-off](security-certification.md). For Azure deployments,
   verify access and masking in an authorized [sandbox](azure-integration-testing.md).
   Do not use production credentials for validation or publish private evidence.
5. Review the upstream license notices and distribution permissions for the
   complete bundle. Keep release approval separate from generating the archive.

## Prepare a candidate

Use a clean, trusted checkout of the reviewed commit with Git and Python 3.10+.
Choose a new directory under a trusted parent outside the checkout. The version
below is illustrative and does not reserve a release number.

    git rev-parse HEAD
    python3 scripts/prepare-release.py v1.0.0-rc.1 ../candidate
    cd ../candidate
    sha256sum --check --strict SHA256SUMS

On macOS use `shasum -a 256 -c SHA256SUMS`. Compare COMMIT with the reviewed
SHA. If approved, attach the ZIP, COMMIT and SHA256SUMS together to a release
at that exact commit. Mark candidates as prereleases. Publish the expected ZIP
digest through a separately trusted channel. GitHub-generated source downloads
are different files. Never reuse a version for a changed archive.

## Developer installation

Before extraction, compare the downloaded ZIP digest against the independently
trusted value. Use `sha256sum` on Linux, `shasum -a 256` on macOS or
`Get-FileHash -Algorithm SHA256` in PowerShell. A checksum downloaded with the
ZIP alone cannot authenticate its publisher. Stop if the digest or revision
differs. Extract into a new disposable directory and review SECURITY.md first.

Keep the checkout read-only for agent sessions. Start with a non-sensitive
sample project, no cloud credentials and network access off. Follow the
[host setup](../README.md#host-setup) for the chosen client. Review external
guidance before use. The ZIP has no Git history. Install the publication guard
from a reviewed copy into each trusted Git clone as described in
[SECURITY.md](../SECURITY.md). To roll back, restore the previous verified
version and host configuration, including its reviewed guard.
