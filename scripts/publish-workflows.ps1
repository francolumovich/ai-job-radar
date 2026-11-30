# Publishes the production workflows and restarts n8n so the changes take effect.
# In n8n 2.x a published workflow (webhook or schedule) can only call sub-workflows that are published too,
# so the orchestrator and every sub-workflow it calls are published together.
# Usage (PowerShell 7+, stack running): ./scripts/import-workflows.ps1; ./scripts/publish-workflows.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$production = @(
    "StoreJobsSubflow",   # Store jobs
    "SourceWWRrss0001",   # Source We Work Remotely
    "SourceGetOnBoard",   # Source Get on Board
    "SourceATScompany",   # Source ATS companies
    "IngestAllSources",   # Ingest all sources (orchestrator, local webhook)
    "ExtractNewJobs01",   # Extract new jobs (rules + model + scoring, local webhook)
    "DeliverNewJobs01",   # Deliver new jobs (sheet + email, local webhook)
    "DailyRadarRun001"    # Daily run (schedule: weekdays 12:00)
)

Push-Location $root
try {
    foreach ($id in $production) {
        docker compose exec -T -e N8N_RUNNERS_BROKER_PORT=5690 n8n n8n publish:workflow --id=$id 2>&1 |
            Where-Object { "$_" -match '^Publishing' }
        if ($LASTEXITCODE -ne 0) { throw "Publishing $id failed (exit $LASTEXITCODE)" }
    }
    docker compose restart n8n | Out-Null
    for ($i = 0; $i -lt 30; $i++) {
        try { if ((Invoke-WebRequest http://127.0.0.1:5678/healthz -TimeoutSec 2).StatusCode -eq 200) { Write-Host "n8n restarted with the published versions."; return } }
        catch { Start-Sleep 2 }
    }
    throw "n8n did not come back after the restart."
}
finally { Pop-Location }
