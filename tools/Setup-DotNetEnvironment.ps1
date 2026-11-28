<#
.SYNOPSIS
    Idempotent, unattended-ready .NET 11 SDK and developer tooling setup script for workstations and VMs.

.DESCRIPTION
    Recovered and modernized from the pre-migration TAPS.PricingCalculation environment setup script
    (commit f2cc397055eddc0e620b0958188f632419f2c7d8, Src/Backend/PricingCalculation/tools/scripts/ensure-python-runtime.ps1).
    All legacy Python/pip/wheel/appsettings bootstrap steps have been removed in favor of pure .NET SDK
    and opt-in .NET developer tooling provisioning.

    By default (-Channel '11.0' -Quality 'GA' -Scope 'Auto'):
      - Checks existing `dotnet --list-sdks` installations first and skips download if a matching .NET 11 SDK is present.
      - Auto-selects Machine scope ($env:ProgramFiles\dotnet) when elevated as Administrator/root, or User scope
        (%LOCALAPPDATA%\Microsoft\dotnet on Windows, ~/.dotnet on Linux/macOS) when non-elevated.
      - Configures TLS 1.2+, downloads Microsoft's official dotnet-install script cleanly, installs the target SDK,
        and updates DOTNET_ROOT and PATH for both the current session and persistent User/Machine environment.
      - Verifies installation at completion with `dotnet --list-sdks` and `dotnet --info`.

.EXAMPLE
    . .\tools\Setup-DotNetEnvironment.ps1

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\Setup-DotNetEnvironment.ps1 -SdkVersion 11.0.100 -NonInteractive

.EXAMPLE
    . .\tools\Setup-DotNetEnvironment.ps1 -Channel 11.0 -InstallCredProvider -TrustDevCert
#>
[CmdletBinding()]
param(
    [Parameter()]
    [string]$Channel = '11.0',

    [Parameter()]
    [Alias('Version')]
    [string]$SdkVersion = '',

    [Parameter()]
    [string]$GlobalJsonPath = '',

    [Parameter()]
    [ValidateSet('GA', 'preview', 'daily')]
    [string]$Quality = 'GA',

    [Parameter()]
    [ValidateSet('Auto', 'User', 'Machine')]
    [string]$Scope = 'Auto',

    [Parameter()]
    [string]$InstallDir = '',

    [Parameter()]
    [ValidateSet('auto', 'x64', 'x86', 'arm64')]
    [string]$Architecture = 'auto',

    [Parameter()]
    [string[]]$Workloads = @(),

    [Parameter()]
    [switch]$InstallCredProvider,

    [Parameter()]
    [switch]$TrustDevCert,

    [Parameter()]
    [switch]$AllowPrerelease,

    [Parameter()]
    [switch]$SkipProfileUpdate,

    [Parameter()]
    [switch]$Force,

    [switch]$CheckFoundationDocsTools,

    [Parameter()]
    [switch]$NonInteractive
)

if ($CheckFoundationDocsTools) {
    Get-Command git, az -ErrorAction Stop | Out-Null
    az extension show --name azure-devops --query version --output tsv
    if ($LASTEXITCODE -ne 0) { throw 'Install the CLI extension with: az extension add --name azure-devops' }
    return
}

& {
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$isWindowsPlatform = ($PSVersionTable.PSEdition -eq 'Desktop') -or ([bool](Get-Variable -Name IsWindows -ValueOnly -ErrorAction SilentlyContinue))
$dotNetBinaryName = if ($isWindowsPlatform) { 'dotnet.exe' } else { 'dotnet' }
$isUnattended = $NonInteractive.IsPresent -or (-not [Environment]::UserInteractive) -or ($env:CI -eq 'true') -or ($env:TF_BUILD -eq 'True') -or ($env:GITHUB_ACTIONS -eq 'true')

function Write-Step {
    param([Parameter(Mandatory = $true)][string]$Message)

    Write-Host "`n==> $Message"
}

function Enable-ModernTls {
    try {
        $currentProtocol = [System.Net.ServicePointManager]::SecurityProtocol
        $updatedProtocol = $currentProtocol -bor [System.Net.SecurityProtocolType]::Tls12
        if ([enum]::IsDefined([System.Net.SecurityProtocolType], 'Tls13')) {
            $tls13 = [System.Net.SecurityProtocolType]'Tls13'
            $updatedProtocol = $updatedProtocol -bor $tls13
        }
        [System.Net.ServicePointManager]::SecurityProtocol = $updatedProtocol
    }
    catch {
        # Modern .NET runtimes delegate cipher/protocol negotiation to the OS TLS stack.
    }
}

function Test-IsElevated {
    if ($isWindowsPlatform) {
        $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
        if ($null -eq $identity) {
            return $false
        }
        $principal = [Security.Principal.WindowsPrincipal]::new($identity)
        return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    }

    $idCmd = Get-Command -Name 'id' -ErrorAction SilentlyContinue
    if ($null -ne $idCmd) {
        $uidText = [string](& $idCmd.Source -u 2>$null)
        return ($uidText.Trim() -eq '0')
    }

    return $false
}

function Get-PowerShellHostExecutable {
    $currentProcess = Get-Process -Id $PID -ErrorAction SilentlyContinue
    if ($null -ne $currentProcess -and -not [string]::IsNullOrWhiteSpace($currentProcess.Path) -and (Test-Path -LiteralPath $currentProcess.Path)) {
        return $currentProcess.Path
    }

    if ($isWindowsPlatform) {
        return 'powershell.exe'
    }

    return 'pwsh'
}

function Invoke-CheckedCommand {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [string[]]$Arguments = @(),
        [Parameter(Mandatory = $true)][string]$FailureMessage
    )

    $global:LASTEXITCODE = 0
    if ($FilePath.EndsWith('.ps1', [System.StringComparison]::OrdinalIgnoreCase)) {
        $psHost = Get-PowerShellHostExecutable
        $psArgs = @('-NoProfile')
        if ($isWindowsPlatform) {
            $psArgs += @('-ExecutionPolicy', 'Bypass')
        }
        if ($isUnattended) {
            $psArgs += '-NonInteractive'
        }
        $psArgs += @('-File', $FilePath)
        $psArgs += $Arguments
        & $psHost @psArgs | Out-Host
    }
    elseif ($FilePath.EndsWith('.sh', [System.StringComparison]::OrdinalIgnoreCase)) {
        & bash $FilePath @Arguments | Out-Host
    }
    else {
        & $FilePath @Arguments | Out-Host
    }

    $exitCode = $LASTEXITCODE
    if ($exitCode -ne 0) {
        throw "$FailureMessage Exit code: $exitCode."
    }
}

function Save-RemoteFile {
    param(
        [Parameter(Mandatory = $true)][string]$Uri,
        [Parameter(Mandatory = $true)][string]$DestinationPath,
        [int]$MaxAttempts = 3
    )

    Enable-ModernTls
    $previousProgress = $ProgressPreference
    $ProgressPreference = 'SilentlyContinue'
    try {
        $requestParams = @{
            Uri         = $Uri
            OutFile     = $DestinationPath
            ErrorAction = 'Stop'
        }
        if ((Get-Command -Name 'Invoke-WebRequest').Parameters.ContainsKey('UseBasicParsing')) {
            $requestParams['UseBasicParsing'] = $true
        }

        for ($attempt = 1; $attempt -le $MaxAttempts; $attempt++) {
            try {
                Invoke-WebRequest @requestParams | Out-Null
                return
            }
            catch {
                if ($attempt -ge $MaxAttempts) {
                    throw "Failed to download '$Uri' after $MaxAttempts attempts: $($_.Exception.Message)"
                }
                [System.Threading.Thread]::Sleep(1500 * $attempt)
            }
        }
    }
    finally {
        $ProgressPreference = $previousProgress
    }
}

function Normalize-DirectoryPath {
    param(
        [Parameter()][AllowNull()][AllowEmptyString()][string]$PathValue = ''
    )

    if ([string]::IsNullOrWhiteSpace($PathValue)) {
        return ''
    }

    $trimmed = $PathValue.Trim()

    try {
        $full = [System.IO.Path]::GetFullPath($trimmed)
    }
    catch {
        $full = $trimmed
    }

    return $full.TrimEnd('\', '/')
}

function Test-PathEntryPresent {
    param(
        [string[]]$Entries,
        [Parameter(Mandatory = $true)][string]$Candidate
    )

    $normalizedCandidate = Normalize-DirectoryPath -PathValue $Candidate
    $comparison = if ($isWindowsPlatform) { [System.StringComparison]::OrdinalIgnoreCase } else { [System.StringComparison]::Ordinal }

    foreach ($entry in @($Entries)) {
        if ([string]::IsNullOrWhiteSpace($entry)) {
            continue
        }
        $normalizedEntry = Normalize-DirectoryPath -PathValue $entry
        if ([string]::Equals($normalizedEntry, $normalizedCandidate, $comparison)) {
            return $true
        }
    }

    return $false
}

function Get-DotNetRootArchVariableName {
    if ($Architecture -eq 'arm64') { return 'DOTNET_ROOT_ARM64' }
    if ($Architecture -eq 'x86') { return 'DOTNET_ROOT(x86)' }
    if ($Architecture -eq 'x64') { return 'DOTNET_ROOT_X64' }

    if ($isWindowsPlatform) {
        $procArch = if (-not [string]::IsNullOrWhiteSpace($env:PROCESSOR_ARCHITEW6432)) {
            $env:PROCESSOR_ARCHITEW6432
        }
        else {
            [string]$env:PROCESSOR_ARCHITECTURE
        }

        if ($procArch -imatch 'ARM64') { return 'DOTNET_ROOT_ARM64' }
        if ($procArch -imatch 'AMD64|IA64') { return 'DOTNET_ROOT_X64' }
        return 'DOTNET_ROOT(x86)'
    }

    $unameCmd = Get-Command -Name 'uname' -ErrorAction SilentlyContinue
    if ($null -ne $unameCmd) {
        $machineArch = ([string](& $unameCmd.Source -m 2>$null)).Trim()
        if ($machineArch -imatch 'aarch64|arm64') { return 'DOTNET_ROOT_ARM64' }
    }

    return 'DOTNET_ROOT_X64'
}

function Get-UserDotNetToolsDirectory {
    $homeDir = if ($isWindowsPlatform) {
        if (-not [string]::IsNullOrWhiteSpace($env:USERPROFILE)) { $env:USERPROFILE } else { [Environment]::GetFolderPath('UserProfile') }
    }
    else {
        $HOME
    }

    if ([string]::IsNullOrWhiteSpace($homeDir)) {
        return ''
    }

    return (Join-Path (Join-Path $homeDir '.dotnet') 'tools')
}

function Prepend-ProcessPath {
    param([Parameter(Mandatory = $true)][string]$DirectoryPath)

    if ([string]::IsNullOrWhiteSpace($DirectoryPath)) {
        return
    }

    $separator = [string][System.IO.Path]::PathSeparator
    $normalizedTarget = Normalize-DirectoryPath -PathValue $DirectoryPath
    $comparison = if ($isWindowsPlatform) { [System.StringComparison]::OrdinalIgnoreCase } else { [System.StringComparison]::Ordinal }

    $existingParts = @()
    if (-not [string]::IsNullOrWhiteSpace($env:PATH)) {
        $existingParts = @($env:PATH -split [regex]::Escape($separator))
    }

    $filteredParts = @(
        $existingParts | Where-Object {
            -not [string]::IsNullOrWhiteSpace($_) -and
            -not [string]::Equals((Normalize-DirectoryPath -PathValue $_), $normalizedTarget, $comparison)
        }
    )

    $env:PATH = (@($DirectoryPath) + $filteredParts) -join $separator
}

function Append-ProcessPathIfMissing {
    param([Parameter(Mandatory = $true)][string]$DirectoryPath)

    if ([string]::IsNullOrWhiteSpace($DirectoryPath)) {
        return
    }

    $separator = [string][System.IO.Path]::PathSeparator
    $existingParts = @()
    if (-not [string]::IsNullOrWhiteSpace($env:PATH)) {
        $existingParts = @($env:PATH -split [regex]::Escape($separator) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
    }

    if (-not (Test-PathEntryPresent -Entries $existingParts -Candidate $DirectoryPath)) {
        $env:PATH = (@($existingParts) + @($DirectoryPath)) -join $separator
    }
}

function ConvertTo-MsysPath {
    param([Parameter(Mandatory = $true)][string]$WindowsPath)

    $slashed = $WindowsPath.Replace('\', '/')
    if ($slashed -match '^(?<drive>[A-Za-z]):/(?<rest>.*)$') {
        return ('/{0}/{1}' -f $Matches['drive'].ToLowerInvariant(), $Matches['rest'].TrimEnd('/'))
    }

    return $slashed.TrimEnd('/')
}

function Update-MarkedProfileBlock {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [string]$BlockBody = '',
        [switch]$RemoveOnly
    )

    $startMarker = '# >>> AgentGovernance .NET Environment >>>'
    $endMarker = '# <<< AgentGovernance .NET Environment <<<'
    $newline = if ($FilePath.EndsWith('.ps1', [System.StringComparison]::OrdinalIgnoreCase) -and $isWindowsPlatform) { "`r`n" } else { "`n" }
    $blockRegex = [regex]::new('(?ms)^[ \t]*' + [regex]::Escape($startMarker) + '.*?^[ \t]*' + [regex]::Escape($endMarker) + '[ \t]*(?:\r?\n)?')

    $exists = Test-Path -LiteralPath $FilePath
    if ($RemoveOnly.IsPresent) {
        if (-not $exists) {
            return $false
        }
        $raw = [System.IO.File]::ReadAllText($FilePath)
        if (-not $blockRegex.IsMatch($raw)) {
            return $false
        }
        $cleaned = $blockRegex.Replace($raw, '').TrimEnd()
        $finalText = if ([string]::IsNullOrWhiteSpace($cleaned)) { '' } else { $cleaned + $newline }
        [System.IO.File]::WriteAllText($FilePath, $finalText, [System.Text.UTF8Encoding]::new($false))
        return $true
    }

    $renderedBlock = $startMarker + $newline + $BlockBody.TrimEnd() + $newline + $endMarker + $newline
    $existingRaw = if ($exists) { [System.IO.File]::ReadAllText($FilePath) } else { '' }

    $updatedRaw = if ($blockRegex.IsMatch($existingRaw)) {
        $blockRegex.Replace($existingRaw, $renderedBlock, 1)
    }
    elseif ([string]::IsNullOrWhiteSpace($existingRaw)) {
        $renderedBlock
    }
    else {
        $existingRaw.TrimEnd() + $newline + $newline + $renderedBlock
    }

    if ($exists -and [string]::Equals($existingRaw, $updatedRaw, [System.StringComparison]::Ordinal)) {
        return $false
    }

    $parentDir = Split-Path -Parent $FilePath
    if (-not [string]::IsNullOrWhiteSpace($parentDir)) {
        New-Item -ItemType Directory -Force -Path $parentDir | Out-Null
    }

    [System.IO.File]::WriteAllText($FilePath, $updatedRaw, [System.Text.UTF8Encoding]::new($false))
    return $true
}

function Test-MachinePathShadowsDotNetRoot {
    param([Parameter(Mandatory = $true)][string]$DotNetRootDir)

    if (-not $isWindowsPlatform) {
        return $false
    }

    $normalizedTarget = Normalize-DirectoryPath -PathValue $DotNetRootDir
    $separator = [string][System.IO.Path]::PathSeparator
    $machineEntries = @([string][Environment]::GetEnvironmentVariable('Path', 'Machine') -split [regex]::Escape($separator))

    foreach ($entry in $machineEntries) {
        if ([string]::IsNullOrWhiteSpace($entry)) {
            continue
        }
        $expanded = [Environment]::ExpandEnvironmentVariables($entry.Trim())
        $normalizedEntry = Normalize-DirectoryPath -PathValue $expanded
        if ([string]::IsNullOrWhiteSpace($normalizedEntry)) {
            continue
        }
        if ([string]::Equals($normalizedEntry, $normalizedTarget, [System.StringComparison]::OrdinalIgnoreCase)) {
            return $false
        }
        $candidateExe = Join-Path $normalizedEntry $dotNetBinaryName
        if (Test-Path -LiteralPath $candidateExe) {
            return $true
        }
    }

    return $false
}

function Sync-ShellStartupProfiles {
    param(
        [Parameter(Mandatory = $true)][string]$DotNetRootDir,
        [Parameter(Mandatory = $true)][string]$ArchVarName,
        [string]$UserToolsDir = '',
        [Parameter(Mandatory = $true)][ValidateSet('User', 'Machine')][string]$TargetScope
    )

    if ($SkipProfileUpdate.IsPresent) {
        return
    }

    if ($isWindowsPlatform) {
        $documentsDir = ''
        if ($null -ne $PROFILE -and $null -ne $PROFILE.PSObject.Properties['CurrentUserAllHosts'] -and -not [string]::IsNullOrWhiteSpace([string]$PROFILE.CurrentUserAllHosts)) {
            $documentsDir = Split-Path -Parent (Split-Path -Parent ([string]$PROFILE.CurrentUserAllHosts))
        }
        if ([string]::IsNullOrWhiteSpace($documentsDir)) {
            $documentsDir = [Environment]::GetFolderPath('MyDocuments')
        }
        if ([string]::IsNullOrWhiteSpace($documentsDir) -and -not [string]::IsNullOrWhiteSpace($env:USERPROFILE)) {
            $documentsDir = Join-Path $env:USERPROFILE 'Documents'
        }

        $psProfilePaths = @()
        if (-not [string]::IsNullOrWhiteSpace($documentsDir)) {
            $psProfilePaths += (Join-Path (Join-Path $documentsDir 'WindowsPowerShell') 'profile.ps1')
            $psProfilePaths += (Join-Path (Join-Path $documentsDir 'PowerShell') 'profile.ps1')
        }

        $needsShadowOverride = ($TargetScope -eq 'User') -and (Test-MachinePathShadowsDotNetRoot -DotNetRootDir $DotNetRootDir)
        $escapedRoot = $DotNetRootDir.Replace("'", "''")
        $escapedExe = (Join-Path $DotNetRootDir $dotNetBinaryName).Replace("'", "''")
        $escapedTools = $UserToolsDir.Replace("'", "''")

        $psBlockLines = @(
            "if (Test-Path -LiteralPath '$escapedExe') {",
            "    `$env:DOTNET_ROOT = '$escapedRoot'",
            "    [Environment]::SetEnvironmentVariable('$ArchVarName', '$escapedRoot', 'Process')",
            "    `$__agEntries = @('$escapedRoot'" + $(if (-not [string]::IsNullOrWhiteSpace($UserToolsDir)) { ", '$escapedTools'" } else { '' }) + ")",
            "    `$__agExisting = @(`$env:PATH -split ';' | Where-Object { -not [string]::IsNullOrWhiteSpace(`$_) -and (`$__agEntries -notcontains `$_.TrimEnd('\')) })",
            "    `$env:PATH = (`$__agEntries + `$__agExisting) -join ';'",
            "    Remove-Variable -Name __agEntries, __agExisting -ErrorAction SilentlyContinue",
            "}"
        )
        $psBlock = $psBlockLines -join "`r`n"

        foreach ($profilePath in $psProfilePaths) {
            if ($needsShadowOverride) {
                if (Update-MarkedProfileBlock -FilePath $profilePath -BlockBody $psBlock) {
                    Write-Host "Configured PowerShell startup PATH priority in '$profilePath'."
                }
            }
            else {
                if (Update-MarkedProfileBlock -FilePath $profilePath -RemoveOnly) {
                    Write-Host "Removed superseded PowerShell startup PATH override from '$profilePath'."
                }
            }
        }

        if ($needsShadowOverride) {
            try {
                $currentUserPolicy = Get-ExecutionPolicy -Scope CurrentUser -ErrorAction SilentlyContinue
                $effectivePolicy = Get-ExecutionPolicy -ErrorAction SilentlyContinue
                if ($currentUserPolicy -in @('Undefined', 'Restricted') -and $effectivePolicy -eq 'Restricted') {
                    Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force -ErrorAction Stop
                    Write-Host 'Set CurrentUser PowerShell ExecutionPolicy to RemoteSigned so startup profile can load.'
                }
            }
            catch {
                # Group Policy may manage ExecutionPolicy centrally; registry PATH and DOTNET_ROOT remain active.
            }
        }

        if (-not [string]::IsNullOrWhiteSpace($env:USERPROFILE)) {
            $bashRcPath = Join-Path $env:USERPROFILE '.bashrc'
            $gitBashExists = ($null -ne (Get-Command -Name 'bash' -ErrorAction SilentlyContinue)) -or (Test-Path -LiteralPath $bashRcPath)
            if ($gitBashExists) {
                $msysRoot = ConvertTo-MsysPath -WindowsPath $DotNetRootDir
                $msysTools = if (-not [string]::IsNullOrWhiteSpace($UserToolsDir)) { ConvertTo-MsysPath -WindowsPath $UserToolsDir } else { '' }
                $bashPathPrefix = if (-not [string]::IsNullOrWhiteSpace($msysTools)) { "$msysRoot`:$msysTools" } else { $msysRoot }
                $bashBlock = @(
                    "if [ -x `"$msysRoot/dotnet.exe`" ]; then",
                    "  export DOTNET_ROOT=`"$DotNetRootDir`"",
                    "  export PATH=`"$bashPathPrefix`:`$PATH`"",
                    "fi"
                ) -join "`n"

                if ($needsShadowOverride) {
                    [void](Update-MarkedProfileBlock -FilePath $bashRcPath -BlockBody $bashBlock)
                }
                else {
                    [void](Update-MarkedProfileBlock -FilePath $bashRcPath -RemoveOnly)
                }
            }
        }

        return
    }

    $posixToolsSuffix = if (-not [string]::IsNullOrWhiteSpace($UserToolsDir)) { ":$UserToolsDir" } else { ':$HOME/.dotnet/tools' }
    $posixBlock = @(
        "if [ -x `"$DotNetRootDir/dotnet`" ]; then",
        "  export DOTNET_ROOT=`"$DotNetRootDir`"",
        "  export $ArchVarName=`"$DotNetRootDir`"",
        "  case `":`$PATH:`" in",
        "    *:`"$DotNetRootDir`":*) ;;",
        "    *) export PATH=`"$DotNetRootDir`:`$PATH`" ;;",
        "  esac",
        "  case `":`$PATH:`" in",
        "    *:`"${posixToolsSuffix.TrimStart(':')}`":*) ;;",
        "    *) export PATH=`"`$PATH$posixToolsSuffix`" ;;",
        "  esac",
        "fi"
    ) -join "`n"

    if ($TargetScope -eq 'Machine' -and (Test-Path -LiteralPath '/etc/profile.d')) {
        $etcProfileScript = '/etc/profile.d/dotnet-agentgovernance.sh'
        [System.IO.File]::WriteAllText($etcProfileScript, "#!/usr/bin/env sh`n$posixBlock`n", [System.Text.UTF8Encoding]::new($false))
        Write-Host "Configured system shell PATH in '$etcProfileScript'."
        return
    }

    if (-not [string]::IsNullOrWhiteSpace($HOME)) {
        foreach ($rcName in @('.profile', '.bashrc', '.zshrc')) {
            $rcPath = Join-Path $HOME $rcName
            if ($rcName -ne '.zshrc' -or (Test-Path -LiteralPath $rcPath)) {
                if (Update-MarkedProfileBlock -FilePath $rcPath -BlockBody $posixBlock) {
                    Write-Host "Configured shell PATH in '$rcPath'."
                }
            }
        }
    }
}

function Update-RegistryScopePath {
    param(
        [Parameter(Mandatory = $true)][ValidateSet('User', 'Machine')][string]$RegistryScope,
        [string[]]$PrependDirectories = @(),
        [string[]]$AppendDirectories = @()
    )

    $regHive = if ($RegistryScope -eq 'Machine') { [Microsoft.Win32.Registry]::LocalMachine } else { [Microsoft.Win32.Registry]::CurrentUser }
    $subKeyPath = if ($RegistryScope -eq 'Machine') { 'SYSTEM\CurrentControlSet\Control\Session Manager\Environment' } else { 'Environment' }

    $regKey = $regHive.OpenSubKey($subKeyPath, $true)
    if ($null -eq $regKey) {
        return $false
    }

    try {
        $rawCurrentPath = [string]$regKey.GetValue('Path', '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
        $separator = [string][System.IO.Path]::PathSeparator
        $rawTokens = @()
        if (-not [string]::IsNullOrWhiteSpace($rawCurrentPath)) {
            $rawTokens = @($rawCurrentPath -split [regex]::Escape($separator) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
        }

        $prependClean = @($PrependDirectories | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
        $prependNormalized = @($prependClean | ForEach-Object { Normalize-DirectoryPath -PathValue $_ })

        $remainingTokens = @()
        foreach ($token in $rawTokens) {
            $expandedToken = [Environment]::ExpandEnvironmentVariables($token.Trim())
            $normalizedToken = Normalize-DirectoryPath -PathValue $expandedToken
            $matchesPrepend = $false
            foreach ($prepNorm in $prependNormalized) {
                if ([string]::Equals($normalizedToken, $prepNorm, [System.StringComparison]::OrdinalIgnoreCase)) {
                    $matchesPrepend = $true
                    break
                }
            }
            if (-not $matchesPrepend) {
                $remainingTokens += $token.Trim()
            }
        }

        $combinedTokens = @($prependClean) + @($remainingTokens)

        foreach ($appendDir in @($AppendDirectories | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })) {
            $appendNorm = Normalize-DirectoryPath -PathValue $appendDir
            $alreadyPresent = $false
            foreach ($existingToken in $combinedTokens) {
                $expandedExisting = [Environment]::ExpandEnvironmentVariables($existingToken)
                if ([string]::Equals((Normalize-DirectoryPath -PathValue $expandedExisting), $appendNorm, [System.StringComparison]::OrdinalIgnoreCase)) {
                    $alreadyPresent = $true
                    break
                }
            }
            if (-not $alreadyPresent) {
                $combinedTokens += $appendDir
            }
        }

        $newPathString = ($combinedTokens -join $separator)
        if ([string]::Equals($rawCurrentPath, $newPathString, [System.StringComparison]::Ordinal)) {
            return $false
        }

        $regKey.SetValue('Path', $newPathString, [Microsoft.Win32.RegistryValueKind]::ExpandString)
        return $true
    }
    finally {
        $regKey.Dispose()
    }
}

function Ensure-PersistentDotNetEnvironment {
    param(
        [Parameter(Mandatory = $true)][string]$DotNetRootDir,
        [Parameter(Mandatory = $true)][string]$ArchVarName,
        [string]$UserToolsDir = '',
        [Parameter(Mandatory = $true)][ValidateSet('User', 'Machine')][string]$TargetScope
    )

    if (-not $isWindowsPlatform) {
        Sync-ShellStartupProfiles -DotNetRootDir $DotNetRootDir -ArchVarName $ArchVarName -UserToolsDir $UserToolsDir -TargetScope $TargetScope
        return
    }

    $normalizedTarget = Normalize-DirectoryPath -PathValue $DotNetRootDir
    $broadcastNeeded = $false

    if ($TargetScope -eq 'Machine') {
        foreach ($varName in @('DOTNET_ROOT', $ArchVarName)) {
            $currentVal = [string][Environment]::GetEnvironmentVariable($varName, 'Machine')
            if (-not [string]::Equals((Normalize-DirectoryPath -PathValue $currentVal), $normalizedTarget, [System.StringComparison]::OrdinalIgnoreCase)) {
                [Environment]::SetEnvironmentVariable($varName, $DotNetRootDir, 'Machine')
                Write-Host "Updated Machine $varName to '$DotNetRootDir'."
                $broadcastNeeded = $false
            }
        }

        if (Update-RegistryScopePath -RegistryScope 'Machine' -PrependDirectories @($DotNetRootDir)) {
            Write-Host "Prepended '$DotNetRootDir' to Machine PATH."
            $broadcastNeeded = $true
        }

        if (-not [string]::IsNullOrWhiteSpace($UserToolsDir)) {
            if (Update-RegistryScopePath -RegistryScope 'User' -AppendDirectories @($UserToolsDir)) {
                Write-Host "Added '$UserToolsDir' to User PATH."
                $broadcastNeeded = $true
            }
        }

        foreach ($varName in @('DOTNET_ROOT', $ArchVarName)) {
            $staleUserVal = [string][Environment]::GetEnvironmentVariable($varName, 'User')
            if (-not [string]::IsNullOrWhiteSpace($staleUserVal) -and
                -not [string]::Equals((Normalize-DirectoryPath -PathValue $staleUserVal), $normalizedTarget, [System.StringComparison]::OrdinalIgnoreCase)) {
                [Environment]::SetEnvironmentVariable($varName, $DotNetRootDir, 'User')
                Write-Host "Aligned User $varName to '$DotNetRootDir'."
                $broadcastNeeded = $false
            }
        }

        if ($broadcastNeeded) {
            [Environment]::SetEnvironmentVariable('DOTNET_ROOT', $DotNetRootDir, 'Machine')
        }
    }
    else {
        foreach ($varName in @('DOTNET_ROOT', $ArchVarName)) {
            $currentUserVal = [string][Environment]::GetEnvironmentVariable($varName, 'User')
            if (-not [string]::Equals((Normalize-DirectoryPath -PathValue $currentUserVal), $normalizedTarget, [System.StringComparison]::OrdinalIgnoreCase)) {
                [Environment]::SetEnvironmentVariable($varName, $DotNetRootDir, 'User')
                Write-Host "Updated User $varName to '$DotNetRootDir'."
                $broadcastNeeded = $false
            }
        }

        $appendList = if (-not [string]::IsNullOrWhiteSpace($UserToolsDir)) { @($UserToolsDir) } else { @() }
        if (Update-RegistryScopePath -RegistryScope 'User' -PrependDirectories @($DotNetRootDir) -AppendDirectories $appendList) {
            Write-Host "Prepended '$DotNetRootDir' to User PATH."
            $broadcastNeeded = $true
        }

        if ($broadcastNeeded) {
            # Re-writing via Environment.SetEnvironmentVariable broadcasts WM_SETTINGCHANGE ('Environment') to Windows Explorer/IDEs.
            [Environment]::SetEnvironmentVariable('DOTNET_ROOT', $DotNetRootDir, 'User')
        }
    }

    Sync-ShellStartupProfiles -DotNetRootDir $DotNetRootDir -ArchVarName $ArchVarName -UserToolsDir $UserToolsDir -TargetScope $TargetScope
}

function Resolve-TargetSpecification {
    $resolvedVersion = $SdkVersion.Trim()
    $resolvedChannel = $Channel.Trim()
    $allowPrereleaseEffective = $AllowPrerelease.IsPresent -or ($Quality -ine 'GA')

    if (-not [string]::IsNullOrWhiteSpace($GlobalJsonPath)) {
        if (-not (Test-Path -LiteralPath $GlobalJsonPath)) {
            throw "Specified global.json file was not found at '$GlobalJsonPath'."
        }
        $globalJsonContent = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $GlobalJsonPath).Path)
        $globalJson = $globalJsonContent | ConvertFrom-Json
        $sdkProp = $globalJson.PSObject.Properties['sdk']
        if ($null -eq $sdkProp -or $null -eq $sdkProp.Value -or $null -eq $sdkProp.Value.PSObject.Properties['version']) {
            throw "global.json at '$GlobalJsonPath' does not define 'sdk.version'."
        }
        if ([string]::IsNullOrWhiteSpace($resolvedVersion)) {
            $resolvedVersion = ([string]$sdkProp.Value.version).Trim()
        }
        $allowPreProp = $sdkProp.Value.PSObject.Properties['allowPrerelease']
        if ($null -ne $allowPreProp -and [bool]$allowPreProp.Value) {
            $allowPrereleaseEffective = $true
        }
    }

    if (-not [string]::IsNullOrWhiteSpace($resolvedVersion)) {
        if ($resolvedVersion.Contains('-')) {
            $allowPrereleaseEffective = $true
        }
        return [pscustomobject]@{
            Mode            = 'Version'
            SdkVersion      = $resolvedVersion
            Channel         = $resolvedChannel
            Quality         = $Quality
            AllowPrerelease = $allowPrereleaseEffective
            DisplayLabel    = ".NET SDK $resolvedVersion"
        }
    }

    if ([string]::IsNullOrWhiteSpace($resolvedChannel)) {
        throw 'Either -Channel or -SdkVersion must be non-empty.'
    }

    return [pscustomobject]@{
        Mode            = 'Channel'
        SdkVersion      = ''
        Channel         = $resolvedChannel
        Quality         = $Quality
        AllowPrerelease = $allowPrereleaseEffective
        DisplayLabel    = ".NET SDK channel $resolvedChannel ($Quality)"
    }
}

function Resolve-InstallScopeAndDirectory {
    $elevated = Test-IsElevated
    $effectiveScope = switch ($Scope) {
        'Auto' { if ($elevated) { 'Machine' } else { 'User' } }
        'Machine' {
            if (-not $elevated) {
                throw "Scope 'Machine' requires an elevated Administrator/root session. Re-run from an elevated shell or pass '-Scope User' (or default '-Scope Auto')."
            }
            'Machine'
        }
        'User' { 'User' }
    }

    $explicitInstallDir = -not [string]::IsNullOrWhiteSpace($InstallDir)
    $resolvedDir = if ($explicitInstallDir) {
        [System.IO.Path]::GetFullPath($InstallDir.Trim())
    }
    elseif ($isWindowsPlatform) {
        if ($effectiveScope -eq 'Machine') {
            Join-Path $env:ProgramFiles 'dotnet'
        }
        else {
            $localAppData = [string]$env:LOCALAPPDATA
            if ([string]::IsNullOrWhiteSpace($localAppData)) {
                $localAppData = Join-Path $env:USERPROFILE 'AppData\Local'
            }
            Join-Path $localAppData 'Microsoft\dotnet'
        }
    }
    else {
        if ($effectiveScope -eq 'Machine') {
            '/usr/share/dotnet'
        }
        else {
            Join-Path $HOME '.dotnet'
        }
    }

    return [pscustomobject]@{
        Elevated           = $elevated
        EffectiveScope     = $effectiveScope
        InstallDir         = $resolvedDir
        ExplicitInstallDir = $explicitInstallDir
    }
}

function Get-SdkEntriesFromExecutable {
    param([Parameter(Mandatory = $true)][string]$ExecutablePath)

    if (-not (Test-Path -LiteralPath $ExecutablePath)) {
        return @()
    }

    $rawLines = @()
    $previousEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $rawLines = @(& $ExecutablePath --list-sdks 2>$null)
    }
    catch {
        return @()
    }
    finally {
        $ErrorActionPreference = $previousEap
    }

    $entries = @()
    foreach ($line in $rawLines) {
        $text = [string]$line
        $match = [regex]::Match($text.Trim(), '^(?<version>\S+)\s+\[(?<sdkRoot>.+)\]$')
        if (-not $match.Success) {
            continue
        }

        $versionText = $match.Groups['version'].Value
        $corePart = ($versionText -split '-', 2)[0]
        $parsedCore = $null
        if (-not [version]::TryParse($corePart, [ref]$parsedCore)) {
            continue
        }

        $entries += [pscustomobject]@{
            VersionText  = $versionText
            CoreVersion  = $parsedCore
            IsPrerelease = $versionText.Contains('-')
            SdkBaseDir   = $match.Groups['sdkRoot'].Value
            Executable   = $ExecutablePath
            DotNetRoot   = Split-Path -Parent $ExecutablePath
        }
    }

    return $entries
}

function Test-SdkEntryMatchesTarget {
    param(
        [Parameter(Mandatory = $true)][pscustomobject]$Entry,
        [Parameter(Mandatory = $true)][pscustomobject]$TargetSpec
    )

    if ($TargetSpec.Mode -eq 'Version') {
        if ([string]::Equals($Entry.VersionText, $TargetSpec.SdkVersion, [System.StringComparison]::OrdinalIgnoreCase)) {
            return $true
        }

        $targetCoreText = ($TargetSpec.SdkVersion -split '-', 2)[0]
        $targetCore = $null
        if (-not $TargetSpec.SdkVersion.Contains('-') -and
            [version]::TryParse($targetCoreText, [ref]$targetCore) -and
            (-not $Entry.IsPrerelease) -and
            $Entry.CoreVersion.Major -eq $targetCore.Major -and
            $Entry.CoreVersion.Minor -eq $targetCore.Minor -and
            $Entry.CoreVersion -ge $targetCore) {
            return $true
        }

        return $false
    }

    $channelMatch = [regex]::Match($TargetSpec.Channel, '^(?<major>\d+)\.(?<minor>\d+)(?:\.(?<band>\d)xx)?$')
    if (-not $channelMatch.Success) {
        return $false
    }

    $major = [int]$channelMatch.Groups['major'].Value
    $minor = [int]$channelMatch.Groups['minor'].Value
    if ($Entry.CoreVersion.Major -ne $major -or $Entry.CoreVersion.Minor -ne $minor) {
        return $false
    }

    if ($channelMatch.Groups['band'].Success) {
        $expectedBand = [int]$channelMatch.Groups['band'].Value
        $actualBand = [math]::Floor($Entry.CoreVersion.Build / 100)
        if ($actualBand -ne $expectedBand) {
            return $false
        }
    }

    if (-not $TargetSpec.AllowPrerelease -and $Entry.IsPrerelease) {
        return $false
    }

    return $true
}

function Find-ExistingMatchingSdk {
    param(
        [Parameter(Mandatory = $true)][pscustomobject]$TargetSpec,
        [Parameter(Mandatory = $true)][pscustomobject]$LocationInfo
    )

    $candidateExecutables = @()
    if ($LocationInfo.ExplicitInstallDir) {
        $candidateExecutables += (Join-Path $LocationInfo.InstallDir $dotNetBinaryName)
    }
    else {
        $pathCommand = Get-Command -Name 'dotnet' -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($null -ne $pathCommand -and -not [string]::IsNullOrWhiteSpace($pathCommand.Source)) {
            $candidateExecutables += $pathCommand.Source
        }

        $candidateExecutables += (Join-Path $LocationInfo.InstallDir $dotNetBinaryName)

        if ($isWindowsPlatform) {
            if (-not [string]::IsNullOrWhiteSpace($env:ProgramFiles)) {
                $candidateExecutables += (Join-Path (Join-Path $env:ProgramFiles 'dotnet') $dotNetBinaryName)
            }
            $localAppData = [string]$env:LOCALAPPDATA
            if (-not [string]::IsNullOrWhiteSpace($localAppData)) {
                $candidateExecutables += (Join-Path (Join-Path $localAppData 'Microsoft\dotnet') $dotNetBinaryName)
            }
        }
        else {
            $candidateExecutables += '/usr/share/dotnet/dotnet'
            $candidateExecutables += '/usr/local/share/dotnet/dotnet'
            $candidateExecutables += (Join-Path (Join-Path $HOME '.dotnet') 'dotnet')
        }
    }

    $visited = [System.Collections.Generic.HashSet[string]]::new(
        $(if ($isWindowsPlatform) { [System.StringComparer]::OrdinalIgnoreCase } else { [System.StringComparer]::Ordinal })
    )

    foreach ($candidate in $candidateExecutables) {
        if ([string]::IsNullOrWhiteSpace($candidate) -or -not (Test-Path -LiteralPath $candidate)) {
            continue
        }
        $resolvedCandidate = (Resolve-Path -LiteralPath $candidate).Path
        if (-not $visited.Add($resolvedCandidate)) {
            continue
        }

        $matchingEntries = @(
            Get-SdkEntriesFromExecutable -ExecutablePath $resolvedCandidate |
                Where-Object { Test-SdkEntryMatchesTarget -Entry $_ -TargetSpec $TargetSpec } |
                Sort-Object -Property CoreVersion -Descending
        )

        if ($matchingEntries.Count -gt 0) {
            return $matchingEntries[0]
        }
    }

    return $null
}

function Install-DotNetSdkTarget {
    param(
        [Parameter(Mandatory = $true)][pscustomobject]$TargetSpec,
        [Parameter(Mandatory = $true)][pscustomobject]$LocationInfo
    )

    $targetDir = $LocationInfo.InstallDir
    New-Item -ItemType Directory -Force -Path $targetDir | Out-Null

    $installerExtension = if ($isWindowsPlatform) { 'ps1' } else { 'sh' }
    $installerUrl = "https://dot.net/v1/dotnet-install.$installerExtension"
    $tempInstaller = Join-Path ([System.IO.Path]::GetTempPath()) "dotnet-install-$([guid]::NewGuid().ToString('N')).$installerExtension"

    Write-Step "Installing $($TargetSpec.DisplayLabel) into '$targetDir' (scope: $($LocationInfo.EffectiveScope))"
    try {
        Save-RemoteFile -Uri $installerUrl -DestinationPath $tempInstaller

        if ($isWindowsPlatform) {
            $installArgs = @('-InstallDir', $targetDir, '-NoPath')
            if ($TargetSpec.Mode -eq 'Version') {
                $installArgs += @('-Version', $TargetSpec.SdkVersion)
            }
            else {
                $installArgs += @('-Channel', $TargetSpec.Channel)
                if ($TargetSpec.Quality -ine 'GA') {
                    $installArgs += @('-Quality', $TargetSpec.Quality.ToLowerInvariant())
                }
            }
            if ($Architecture -ne 'auto') {
                $installArgs += @('-Architecture', $Architecture)
            }
        }
        else {
            $installArgs = @('--install-dir', $targetDir, '--no-path')
            if ($TargetSpec.Mode -eq 'Version') {
                $installArgs += @('--version', $TargetSpec.SdkVersion)
            }
            else {
                $installArgs += @('--channel', $TargetSpec.Channel)
                if ($TargetSpec.Quality -ine 'GA') {
                    $installArgs += @('--quality', $TargetSpec.Quality.ToLowerInvariant())
                }
            }
            if ($Architecture -ne 'auto') {
                $installArgs += @('--architecture', $Architecture)
            }
        }

        Invoke-CheckedCommand -FilePath $tempInstaller -Arguments $installArgs -FailureMessage "Failed to install $($TargetSpec.DisplayLabel)."
    }
    finally {
        if (Test-Path -LiteralPath $tempInstaller) {
            Remove-Item -LiteralPath $tempInstaller -Force -ErrorAction SilentlyContinue
        }
    }

    $installedExe = Join-Path $targetDir $dotNetBinaryName
    $verifiedEntries = @(
        Get-SdkEntriesFromExecutable -ExecutablePath $installedExe |
            Where-Object { Test-SdkEntryMatchesTarget -Entry $_ -TargetSpec $TargetSpec } |
            Sort-Object -Property CoreVersion -Descending
    )

    if ($verifiedEntries.Count -eq 0) {
        throw "$($TargetSpec.DisplayLabel) installation finished, but '$installedExe --list-sdks' did not report a matching SDK."
    }

    return $verifiedEntries[0]
}

function Ensure-DotNetWorkloads {
    param(
        [Parameter(Mandatory = $true)][string]$DotNetExecutable,
        [string[]]$WorkloadIds = @()
    )

    $requested = @($WorkloadIds | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | ForEach-Object { $_.Trim() })
    if ($requested.Count -eq 0) {
        return
    }

    Write-Step "Ensuring .NET workloads: $($requested -join ', ')"
    $args = @('workload', 'install') + $requested
    Invoke-CheckedCommand -FilePath $DotNetExecutable -Arguments $args -FailureMessage 'Failed to install requested .NET workloads.'
}

function Ensure-NuGetCredentialProvider {
    if (-not $InstallCredProvider.IsPresent) {
        return
    }

    $userProfileDir = if ($isWindowsPlatform) { $env:USERPROFILE } else { $HOME }
    $providerDll = Join-Path $userProfileDir '.nuget\plugins\netcore\CredentialProvider.Microsoft\CredentialProvider.Microsoft.dll'
    $providerExe = Join-Path $userProfileDir '.nuget\plugins\netfx\CredentialProvider.Microsoft\CredentialProvider.Microsoft.exe'

    if (-not $Force.IsPresent -and ((Test-Path -LiteralPath $providerDll) -or (Test-Path -LiteralPath $providerExe))) {
        Write-Host 'Azure Artifacts Credential Provider is already installed.'
        return
    }

    if (-not $isWindowsPlatform) {
        Write-Step 'Installing Azure Artifacts Credential Provider per-user (POSIX)'
        $tempCredScript = Join-Path ([System.IO.Path]::GetTempPath()) "installcredprovider-$([guid]::NewGuid().ToString('N')).sh"
        try {
            Save-RemoteFile -Uri 'https://aka.ms/install-artifacts-credprovider.sh' -DestinationPath $tempCredScript
            Invoke-CheckedCommand -FilePath $tempCredScript -Arguments @() -FailureMessage 'Failed to install Azure Artifacts Credential Provider.'
        }
        finally {
            if (Test-Path -LiteralPath $tempCredScript) {
                Remove-Item -LiteralPath $tempCredScript -Force -ErrorAction SilentlyContinue
            }
        }
        return
    }

    Write-Step 'Installing Azure Artifacts Credential Provider per-user'
    $tempCredPs1 = Join-Path ([System.IO.Path]::GetTempPath()) "installcredprovider-$([guid]::NewGuid().ToString('N')).ps1"
    try {
        Save-RemoteFile -Uri 'https://aka.ms/install-artifacts-credprovider.ps1' -DestinationPath $tempCredPs1
        Invoke-CheckedCommand -FilePath $tempCredPs1 -Arguments @() -FailureMessage 'Failed to install Azure Artifacts Credential Provider.'
    }
    finally {
        if (Test-Path -LiteralPath $tempCredPs1) {
            Remove-Item -LiteralPath $tempCredPs1 -Force -ErrorAction SilentlyContinue
        }
    }
}

function Ensure-DevelopmentCertificate {
    param([Parameter(Mandatory = $true)][string]$DotNetExecutable)

    if (-not $TrustDevCert.IsPresent) {
        return
    }

    Write-Step 'Checking ASP.NET Core HTTPS development certificate'
    $global:LASTEXITCODE = 0
    & $DotNetExecutable dev-certs https --check --trust *> $null
    if ($LASTEXITCODE -eq 0) {
        Write-Host 'ASP.NET Core HTTPS development certificate is already present and trusted.'
        return
    }

    if (-not $isWindowsPlatform) {
        Write-Host 'Generating ASP.NET Core HTTPS development certificate (trust is OS-specific on Linux).'
        Invoke-CheckedCommand -FilePath $DotNetExecutable -Arguments @('dev-certs', 'https') -FailureMessage 'Failed to generate ASP.NET Core HTTPS development certificate.'
        return
    }

    Write-Step 'Trusting ASP.NET Core HTTPS development certificate'
    Invoke-CheckedCommand -FilePath $DotNetExecutable -Arguments @('dev-certs', 'https', '--trust') -FailureMessage 'Failed to trust the ASP.NET Core HTTPS development certificate.'
}

$env:DOTNET_NOLOGO = '1'
$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE = '1'

Write-Step 'Evaluating .NET SDK environment'
$targetSpec = Resolve-TargetSpecification
$locationInfo = Resolve-InstallScopeAndDirectory

$resolvedSdk = $null
if (-not $Force.IsPresent) {
    $resolvedSdk = Find-ExistingMatchingSdk -TargetSpec $targetSpec -LocationInfo $locationInfo
}

if ($null -ne $resolvedSdk) {
    $resolvedSdk = @($resolvedSdk | Where-Object { $_ -is [pscustomobject] -and $null -ne $_.PSObject.Properties['DotNetRoot'] }) | Select-Object -Last 1
    Write-Host "Satisfied $($targetSpec.DisplayLabel): found SDK $($resolvedSdk.VersionText) at '$($resolvedSdk.DotNetRoot)' (skipping download)."
}
else {
    $installResult = Install-DotNetSdkTarget -TargetSpec $targetSpec -LocationInfo $locationInfo
    $resolvedSdk = @($installResult | Where-Object { $_ -is [pscustomobject] -and $null -ne $_.PSObject.Properties['DotNetRoot'] }) | Select-Object -Last 1
}

if ($null -eq $resolvedSdk) {
    throw "Failed to resolve an installed $($targetSpec.DisplayLabel) SDK metadata object."
}

$effectiveDotNetRoot = $resolvedSdk.DotNetRoot
$effectiveDotNetExe = $resolvedSdk.Executable
$archRootVarName = Get-DotNetRootArchVariableName
$userDotNetToolsDir = Get-UserDotNetToolsDirectory

if (-not [string]::IsNullOrWhiteSpace($userDotNetToolsDir) -and -not (Test-Path -LiteralPath $userDotNetToolsDir)) {
    New-Item -ItemType Directory -Force -Path $userDotNetToolsDir | Out-Null
}

Write-Step 'Configuring .NET environment variables and PATH discoverability'
$env:DOTNET_ROOT = $effectiveDotNetRoot
[Environment]::SetEnvironmentVariable($archRootVarName, $effectiveDotNetRoot, 'Process')
if (-not [string]::IsNullOrWhiteSpace($userDotNetToolsDir)) {
    Append-ProcessPathIfMissing -DirectoryPath $userDotNetToolsDir
}
Prepend-ProcessPath -DirectoryPath $effectiveDotNetRoot
Ensure-PersistentDotNetEnvironment -DotNetRootDir $effectiveDotNetRoot -ArchVarName $archRootVarName -UserToolsDir $userDotNetToolsDir -TargetScope $locationInfo.EffectiveScope

Ensure-DotNetWorkloads -DotNetExecutable $effectiveDotNetExe -WorkloadIds $Workloads
Ensure-NuGetCredentialProvider
Ensure-DevelopmentCertificate -DotNetExecutable $effectiveDotNetExe

Write-Step 'Verifying dotnet discoverability via PATH'
$discoveredDotNet = Get-Command -Name 'dotnet' -CommandType Application -ErrorAction Stop | Select-Object -First 1
$discoveredPath = $discoveredDotNet.Source
$expectedComparison = if ($isWindowsPlatform) { [System.StringComparison]::OrdinalIgnoreCase } else { [System.StringComparison]::Ordinal }
if (-not [string]::Equals((Normalize-DirectoryPath -PathValue (Split-Path -Parent $discoveredPath)), (Normalize-DirectoryPath -PathValue $effectiveDotNetRoot), $expectedComparison)) {
    throw "PATH resolved 'dotnet' to '$discoveredPath' instead of expected '$effectiveDotNetExe'."
}
Write-Host "Resolved 'dotnet' from PATH -> '$discoveredPath' (DOTNET_ROOT='$env:DOTNET_ROOT')."

Write-Step 'Verifying installed .NET SDKs (dotnet --list-sdks)'
Invoke-CheckedCommand -FilePath 'dotnet' -Arguments @('--list-sdks') -FailureMessage 'dotnet --list-sdks verification failed.'

Write-Step 'Verifying .NET host environment (dotnet --info)'
Invoke-CheckedCommand -FilePath 'dotnet' -Arguments @('--info') -FailureMessage 'dotnet --info verification failed.'

Write-Host "`n.NET environment setup completed successfully (SDK $($resolvedSdk.VersionText) discoverable at '$discoveredPath')."
Write-Host "Tip: Open a new terminal (or dot-source '. .\tools\Setup-DotNetEnvironment.ps1') if you ran this script via a child 'powershell -File' command."
}
