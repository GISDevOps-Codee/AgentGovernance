[CmdletBinding()]
param([string]$UpstreamRef, [switch]$DryRun, [switch]$Check, [switch]$Recover)
$ErrorActionPreference = 'Stop'
$options = @()
if ($PSBoundParameters.ContainsKey('UpstreamRef')) { $options += "--ref=$UpstreamRef" }
if ($DryRun) { $options += '--dry-run' }
if ($Check) { $options += '--check' }
if ($Recover) { $options += '--recover' }
& node (Join-Path $PSScriptRoot 'sync.mjs') @options
exit $LASTEXITCODE