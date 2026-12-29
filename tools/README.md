# AgentGovernance Environment & SDK Tooling

This directory provides unattended-ready PowerShell provisioning utilities for developer workstations, build/test VMs, and automated `.NET 11` migration workflows.

## `Setup-DotNetEnvironment.ps1`

`Setup-DotNetEnvironment.ps1` checks for a matching SDK first. A download requires an independently approved SHA-256 of the installer script for the current platform. A version pin alone does not verify the script. If the publisher changes the script, stop and review the new bytes before changing the trusted digest.

### Example

For unattended installation, preconfigure trusted script digests in `AGENT_GOVERNANCE_SDK_INSTALLER_SHA256` and `AGENT_GOVERNANCE_CREDENTIAL_INSTALLER_SHA256`. Explicit parameters override these defaults. Supply reviewed values through your own configuration. Do not derive an approval from an untrusted download.

    . ./tools/Setup-DotNetEnvironment.ps1 -SdkVersion 11.0.100 -SdkInstallerSha256 $approvedDigest

The default affects the current process only for PATH and DOTNET_ROOT. Installing the SDK still writes files. Use a disposable user environment for testing. Before opting into persistent settings, back up PATH, DOTNET_ROOT, architecture-specific variables and shell profiles. Restore those snapshots to undo changes. The script never changes execution policy.

### Parameters

| Option | Default | Meaning |
| --- | --- | --- |
| -SdkInstallerSha256 | Empty | Required for a new SDK installer download. |
| -CredentialInstallerSha256 | Empty | Required when installing the credential provider. |
| -PersistEnvironment | Off | Allow persistent Windows PATH and environment changes. |
| -UpdateProfiles | Off | With -PersistEnvironment, allow shell profile edits on supported platforms. |
| `-Channel` | `'11.0'` | Target `.NET` release channel (`11.0`, `10.0`, `STS`, `LTS`) when `-SdkVersion` is not specified. |
| `-SdkVersion` (`-Version`) | `''` | Exact SDK version override (e.g., `11.0.100`). Takes precedence over `-Channel`. |
| `-GlobalJsonPath` | `''` | Optional path to a `global.json` file whose `sdk.version` is used when `-SdkVersion` is omitted. |
| `-Quality` | `'GA'` | Channel build quality: `GA`, `preview`, or `daily`. |
| `-Scope` | `'User'` | `Auto` (Machine if elevated, User if non-elevated), `User`, or `Machine`. |
| `-InstallDir` | `''` | Custom target directory override. |
| `-Architecture` | `'auto'` | Target SDK architecture: `auto`, `x64`, `x86`, or `arm64`. |
| `-Workloads` | `@()` | Optional `.NET` workload IDs to install via `dotnet workload install`. |
| `-InstallCredProvider` | `$false` | Opt-in installation of the Azure Artifacts NuGet Credential Provider into the user NuGet plugins folder. |
| `-TrustDevCert` | `$false` | Opt-in check and trust of the ASP.NET Core HTTPS development certificate (`dotnet dev-certs https --trust`). |
| `-AllowPrerelease` | `$false` | Allows prerelease SDKs to satisfy channel checks when `-Quality GA` is used. |
| `-SkipProfileUpdate` | `$false` | Skips updating PowerShell/Bash startup profiles when a `User` install is shadowed by `Machine` `PATH`. |
| `-Force` | `$false` | Re-runs SDK installation even when a matching SDK is already detected. |
| `-NonInteractive` | `$false` | Enforces non-interactive child PowerShell invocations (auto-enabled in CI/unattended hosts). |
