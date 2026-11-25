# Exports every n8n workflow to workflows/<slug-of-name>.json. The repo is the source of truth:
# run this after editing in the n8n UI, review the diff, then commit.
# Volatile fields (timestamps, version counters) and sharing data (project and user info) are removed
# so diffs only show real changes and no personal data reaches the repo.
# Pinned data is always emptied: it holds copies of real job postings, which must not be published.
# Usage (PowerShell 7+, stack running): ./scripts/export-workflows.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$workflowsDir = Join-Path $root "workflows"
$tmpDir = Join-Path $workflowsDir ".export-tmp"
$volatile = @("createdAt", "updatedAt", "versionId", "activeVersionId", "versionCounter", "triggerCount", "shared", "versionMetadata")

function ConvertTo-Slug([string]$name) {
    $normalized = $name.Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', ''
    return (($normalized.ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-'))
}

Push-Location $root
try {
    if (Test-Path $tmpDir) { Remove-Item -Recurse -Force $tmpDir }
    New-Item -ItemType Directory -Path $tmpDir | Out-Null

    # Another broker port, because the running n8n already uses the default one (5679).
    docker compose exec -T -e N8N_RUNNERS_BROKER_PORT=5690 n8n `
        n8n export:workflow --all --separate --pretty --output=/workflows/.export-tmp/
    if ($LASTEXITCODE -ne 0) { throw "n8n export failed (exit $LASTEXITCODE)" }

    $exported = Get-ChildItem -Path $tmpDir -Filter *.json
    if ($exported.Count -eq 0) { throw "n8n reported success but wrote no files to $tmpDir" }

    $seen = @{}
    foreach ($file in $exported) {
        $wf = Get-Content -Raw $file.FullName | ConvertFrom-Json -AsHashtable
        if ($wf.isArchived) { Write-Host "Skipped archived '$($wf.name)'"; continue }
        foreach ($key in $volatile) { $wf.Remove($key) }
        $wf["pinData"] = @{}
        $slug = ConvertTo-Slug $wf.name
        if ($seen.ContainsKey($slug)) { throw "Two workflows map to the same file name '$slug.json'. Rename one in n8n." }
        $seen[$slug] = $true
        $target = Join-Path $workflowsDir "$slug.json"
        ($wf | ConvertTo-Json -Depth 100) + "`n" | Set-Content -Path $target -Encoding utf8NoBOM -NoNewline
        Write-Host "Exported '$($wf.name)' -> workflows/$slug.json"
    }
}
finally {
    if (Test-Path $tmpDir) { Remove-Item -Recurse -Force $tmpDir }
    Pop-Location
}
