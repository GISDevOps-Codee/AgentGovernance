[CmdletBinding()]
param(
    [string]$RepositoryRoot = (Split-Path $PSScriptRoot -Parent)
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $RepositoryRoot).ProviderPath
$targets = @()
foreach ($folder in @('scripts', 'tools')) {
    $dir = Join-Path $root $folder
    if (Test-Path -LiteralPath $dir) {
        $targets += Get-ChildItem -LiteralPath $dir -Filter '*.ps1' -File | Sort-Object FullName
    }
}

if (-not $targets.Count) {
    throw 'No PowerShell scripts found under scripts/ or tools/.'
}

$errors = [System.Collections.Generic.List[string]]::new()
$checked = [System.Collections.Generic.List[object]]::new()

foreach ($file in $targets) {
    $tokens = $null
    $parseErrors = $null
    $ast = [System.Management.Automation.Language.Parser]::ParseFile($file.FullName, [ref]$tokens, [ref]$parseErrors)
    $rel = [System.IO.Path]::GetRelativePath($root, $file.FullName).Replace('\', '/')

    if ($parseErrors -and $parseErrors.Count -gt 0) {
        foreach ($err in $parseErrors) {
            $errors.Add("${rel}:$($err.Extent.StartLineNumber): $($err.Message)")
        }
    }

    $content = [System.IO.File]::ReadAllText($file.FullName)
    if ($content -match '(?i)\bSet-ExecutionPolicy\b' -or $content -match '(?i)-ExecutionPolicy\s+Bypass\b') {
        $errors.Add("${rel}: Forbidden execution-policy bypass detected.")
    }

    $paramCount = 0
    if ($ast.ParamBlock -and $ast.ParamBlock.Parameters) {
        $paramCount = $ast.ParamBlock.Parameters.Count
    }

    $checked.Add([pscustomobject]@{
        File       = $rel
        Parameters = $paramCount
        SyntaxOk   = (-not $parseErrors -or $parseErrors.Count -eq 0)
    })
}

foreach ($item in $checked) {
    $status = if ($item.SyntaxOk) { 'OK' } else { 'FAIL' }
    Write-Host "[$status] $($item.File) (params: $($item.Parameters))"
}

if ($errors.Count -gt 0) {
    Write-Error ($errors -join [Environment]::NewLine)
    exit 1
}

Write-Host "Validated $($checked.Count) PowerShell script(s) successfully."
