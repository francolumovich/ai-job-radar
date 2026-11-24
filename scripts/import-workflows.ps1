# Imports the workflows in workflows/*.json into n8n. A workflow with the same id is updated.
# Use it after an agent (or a pull) changed the JSON files, then check the result in the n8n UI.
# Export first if you edited in the UI, or those edits will be overwritten.
# Usage (PowerShell 7+, stack running): ./scripts/import-workflows.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Push-Location $root
try {
    $files = Get-ChildItem -Path (Join-Path $root "workflows") -Filter *.json
    if ($files.Count -eq 0) { throw "No workflow files in workflows/." }
    foreach ($file in $files) {
        $wf = Get-Content -Raw $file.FullName | ConvertFrom-Json
        if (-not $wf.id -or -not $wf.nodes) { throw "$($file.Name) does not look like an n8n workflow export." }
    }

    docker compose exec -T -e N8N_RUNNERS_BROKER_PORT=5690 n8n `
        n8n import:workflow --separate --input=/workflows/
    if ($LASTEXITCODE -ne 0) { throw "n8n import failed (exit $LASTEXITCODE)" }
    Write-Host "Imported $($files.Count) workflow file(s). Check them in the n8n UI."
}
finally {
    Pop-Location
}
