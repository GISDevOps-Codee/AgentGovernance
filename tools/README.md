# AgentGovernance Environment & SDK Tooling

This directory provides unattended-ready PowerShell provisioning utilities for developer workstations, build/test VMs, and automated `.NET 11` migration workflows.

## `Setup-DotNetEnvironment.ps1`

`Setup-DotNetEnvironment.ps1` is a pure-.NET environment bootstrapper recovered and modernized from the pre-migration `TAPS.PricingCalculation` setup script (`f2cc397055eddc0e620b0958188f632419f2c7d8`, formerly `Src/Backend/PricingCalculation/tools/scripts/ensure-python-runtime.ps1`), with all legacy Python/pip/wheel runtime steps removed.

### What It Does

1. **Idempotent SDK Detection:** Inspects `dotnet --list-sdks` across `PATH`, `$env:ProgramFiles\dotnet`, and `%LOCALAPPDATA%\Microsoft\dotnet` (or `~/.dotnet` / `/usr/share/dotnet` on POSIX). If a matching `.NET 11` GA SDK (or requested `-SdkVersion`) is already installed, downloading and re-installing are skipped unless `-Force` is passed.
2. **Privilege-Aware Scope Selection (`-Scope Auto` default):**
   - **Elevated session (Administrator / `root`):** Installs into `$env:ProgramFiles\dotnet` (`/usr/share/dotnet` on Linux/macOS) and updates `Machine` `DOTNET_ROOT`, architecture-matched `DOTNET_ROOT_X64`/`DOTNET_ROOT_ARM64`, and `PATH`.
   - **Non-elevated session (standard developer user):** Installs into `%LOCALAPPDATA%\Microsoft\dotnet` (`~/.dotnet` on Linux/macOS), prepends it (plus `%USERPROFILE%\.dotnet\tools`) to `User` `PATH`, sets `User` `DOTNET_ROOT` and `DOTNET_ROOT_X64`/`DOTNET_ROOT_ARM64`, and — when an older system-wide `C:\Program Files\dotnet` in `Machine` `PATH` would otherwise shadow `User` `PATH` — configures PowerShell (`profile.ps1`) and Git Bash (`~/.bashrc`) startup priority so new terminals immediately discover `.NET 11`.
   - **Explicit `-Scope Machine` without elevation:** Fails fast with an actionable error instead of hanging unattended VMs on an interactive elevation dialog.
3. **VM & Network Resilience:** Enables TLS 1.2+, suppresses slow PowerShell 5.1 progress-bar rendering, retries transient network failures when fetching Microsoft's official `https://dot.net/v1/dotnet-install.ps1` (`.sh` on POSIX), preserves unexpanded `%SystemRoot%` tokens when updating Windows Registry `Path`, and broadcasts `WM_SETTINGCHANGE`.
4. **Opt-In Developer Tooling:** Keeps default execution non-interactive for headless VMs while offering opt-in flags for `.NET` workloads (`-Workloads`), Azure Artifacts NuGet Credential Provider (`-InstallCredProvider`), and ASP.NET Core HTTPS development certificate trust (`-TrustDevCert`).
5. **Post-Install `PATH` Verification:** Resolves `dotnet` directly through `PATH` (`Get-Command dotnet`) and runs `dotnet --list-sdks` and `dotnet --info` before succeeding.

### When Agents or Developers Should Run It

- **Onboarding a new VM or developer machine** before building or testing `.NET 11` (`net11.0` / C# 15) repositories.
- **During `.NET 10 -> .NET 11` pre-migration checks** (`migrate-dotnet10-to-dotnet11` or `dotnet-csharp15-enterprise-governance`) whenever `dotnet --list-sdks` shows no `11.0.*` SDK installed on the host.
- **Aligning a workstation with a repository's `global.json`** via `-GlobalJsonPath`.

### PowerShell Examples

**Interactive developer session (dot-source so the current terminal AND future terminals get `PATH` immediately):**

```powershell
. .\tools\Setup-DotNetEnvironment.ps1
```

**Default `.NET 11` GA installation from a launcher or CI step (auto-selects Machine if elevated, User otherwise):**

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\Setup-DotNetEnvironment.ps1
```

**Unattended VM provisioning (run from an elevated Administrator PowerShell session):**

```powershell
powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File C:\Development\AgentGovernance\tools\Setup-DotNetEnvironment.ps1 -NonInteractive
```

**Install a specific pinned `.NET` SDK version (or preview channel):**

```powershell
# Exact SDK version
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\Setup-DotNetEnvironment.ps1 -SdkVersion 11.0.100

# Preview channel build
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\Setup-DotNetEnvironment.ps1 -Channel 11.0 -Quality preview -AllowPrerelease
```

**Align with a target repository's `global.json` and include local developer tooling:**

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\Setup-DotNetEnvironment.ps1 `
  -GlobalJsonPath ..\TAPS.PricingCalculation\global.json `
  -InstallCredProvider `
  -TrustDevCert
```

### Parameters

| Parameter | Default | Description |
|---|---|---|
| `-Channel` | `'11.0'` | Target `.NET` release channel (`11.0`, `10.0`, `STS`, `LTS`) when `-SdkVersion` is not specified. |
| `-SdkVersion` (`-Version`) | `''` | Exact SDK version override (e.g., `11.0.100`). Takes precedence over `-Channel`. |
| `-GlobalJsonPath` | `''` | Optional path to a `global.json` file whose `sdk.version` is used when `-SdkVersion` is omitted. |
| `-Quality` | `'GA'` | Channel build quality: `GA`, `preview`, or `daily`. |
| `-Scope` | `'Auto'` | `Auto` (Machine if elevated, User if non-elevated), `User`, or `Machine`. |
| `-InstallDir` | `''` | Custom target directory override. |
| `-Architecture` | `'auto'` | Target SDK architecture: `auto`, `x64`, `x86`, or `arm64`. |
| `-Workloads` | `@()` | Optional `.NET` workload IDs to install via `dotnet workload install`. |
| `-InstallCredProvider` | `$false` | Opt-in installation of the Azure Artifacts NuGet Credential Provider into the user NuGet plugins folder. |
| `-TrustDevCert` | `$false` | Opt-in check and trust of the ASP.NET Core HTTPS development certificate (`dotnet dev-certs https --trust`). |
| `-AllowPrerelease` | `$false` | Allows prerelease SDKs to satisfy channel checks when `-Quality GA` is used. |
| `-SkipProfileUpdate` | `$false` | Skips updating PowerShell/Bash startup profiles when a `User` install is shadowed by `Machine` `PATH`. |
| `-Force` | `$false` | Re-runs SDK installation even when a matching SDK is already detected. |
| `-NonInteractive` | `$false` | Enforces non-interactive child PowerShell invocations (auto-enabled in CI/unattended hosts). |
