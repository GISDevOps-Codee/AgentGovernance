#!/usr/bin/env pwsh
& node (Join-Path $PSScriptRoot 'update-skills.mjs') @args
exit $LASTEXITCODE