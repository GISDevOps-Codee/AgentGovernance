[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$SourceRoot,
    [string]$GovernanceRoot = (Split-Path $PSScriptRoot -Parent),
    [string]$UserGuide = 'Shared.Foundation/USAGE_GUIDE.md',
    [string]$Overview = 'Shared.Foundation/PROJECT_OVERVIEW.md',
    [string]$ProjectFile = 'Shared.Foundation/Shared.Foundation.csproj',
    [string]$ReleaseTag,
    [switch]$Check
)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $SourceRoot).ProviderPath
$root = (Resolve-Path -LiteralPath $GovernanceRoot).ProviderPath
$skill = Join-Path $root 'local-skills/shared-foundation-governance'
$references = Join-Path $skill 'references'
$settings = [System.Xml.XmlReaderSettings]::new()
$settings.DtdProcessing = 'Prohibit'
$settings.XmlResolver = $null

function Read-SafeXml([string]$Path) {
    $xmlReader = [System.Xml.XmlReader]::Create($Path, $settings)
    try {
        $doc = [System.Xml.XmlDocument]::new()
        $doc.XmlResolver = $null
        $doc.Load($xmlReader)
        return $doc
    } finally { $xmlReader.Dispose() }
}

$project = Read-SafeXml (Join-Path $source $ProjectFile)
$versions = @($project.SelectNodes('/Project/PropertyGroup/PackageVersion'))
if (!$versions.Count) { $versions = @($project.SelectNodes('/Project/PropertyGroup/Version')) }
if (!$versions.Count) {
    $propsPath = Join-Path $source 'Directory.Build.props'
    if (Test-Path -LiteralPath $propsPath) {
        $props = Read-SafeXml $propsPath
        $versions = @($props.SelectNodes('/Project/PropertyGroup/PackageVersion'))
        if (!$versions.Count) { $versions = @($props.SelectNodes('/Project/PropertyGroup/Version')) }
    }
}
if ($versions.Count -ne 1 -or $versions[0].HasAttribute('Condition') -or $versions[0].ParentNode.HasAttribute('Condition')) {
    throw 'Expected one unconditional, literal package version.'
}
$version = $versions[0].InnerText.Trim()
if ($version -cnotmatch '^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$') { throw "Invalid package version: $version" }
if ($ReleaseTag -and ($ReleaseTag -creplace '^refs/tags/', '') -cne "v$version") { throw "Tag $ReleaseTag does not match package $version" }

$header = [IO.File]::ReadAllText((Join-Path $skill 'SKILL.md')) -split '(?m)^---\r?$', 3
if ($header.Count -ne 3 -or $header[1] -notmatch '(?m)^  foundation_version: "([^"]+)"\s*$') { throw 'Missing reviewed foundation_version in the skill header.' }
$reviewed = $Matches[1]
if ($version -cne $reviewed) { Write-Warning "Docs: $version; reviewed architecture rules: $reviewed. Review this difference before merging." }
$utf8 = [Text.UTF8Encoding]::new($false, $true)
if (!$PSBoundParameters.ContainsKey('UserGuide') -and !(Test-Path -LiteralPath (Join-Path $source $UserGuide)) -and (Test-Path -LiteralPath (Join-Path $source 'docs/UserGuide.md'))) {
    $UserGuide = 'docs/UserGuide.md'
}
if (!$PSBoundParameters.ContainsKey('Overview') -and !(Test-Path -LiteralPath (Join-Path $source $Overview)) -and (Test-Path -LiteralPath (Join-Path $source 'docs/ProjectOverview.md'))) {
    $Overview = 'docs/ProjectOverview.md'
}
$files = [ordered]@{}
foreach ($entry in @(@('USAGE_GUIDE.md', $UserGuide), @('PROJECT_OVERVIEW.md', $Overview))) {
    $text = [IO.File]::ReadAllText((Join-Path $source $entry[1]), $utf8)
    if ([string]::IsNullOrWhiteSpace($text)) { throw "Empty source: $($entry[1])" }
    $files[$entry[0]] = $text.Replace("`r`n", "`n")
}
$files['version.yml'] = "shared-foundation-version: $version`n"
$changed = @(foreach ($name in $files.Keys) {
    $destination = Join-Path $references $name
    if (!(Test-Path -LiteralPath $destination) -or [IO.File]::ReadAllText($destination) -cne $files[$name]) { $name }
})
if (!$Check -and $changed.Count) {
    [void][IO.Directory]::CreateDirectory($references)
    foreach ($name in $changed) { [IO.File]::WriteAllText((Join-Path $references $name), $files[$name], $utf8) }
}
[pscustomobject]@{ Version = $version; ReviewedVersion = $reviewed; Changed = $changed }