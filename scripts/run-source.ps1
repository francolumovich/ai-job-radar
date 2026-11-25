# Runs one source sub-workflow from the CLI (no database involved) and prints a summary of its packages.
# Usage (PowerShell 7+, stack running): ./scripts/run-source.ps1 -Id SourceWWRrss0001
param([Parameter(Mandatory = $true)][string]$Id)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    $raw = docker compose exec -T -e N8N_RUNNERS_BROKER_PORT=5690 n8n n8n execute --id $Id --rawOutput 2>$null | Out-String
    $start = $raw.IndexOf('{')
    if ($start -lt 0) { throw "No JSON in the n8n output:`n$raw" }
    $end = $raw.LastIndexOf('}')
    $run = $raw.Substring($start, $end - $start + 1) | ConvertFrom-Json -Depth 100
    if ($run.data.resultData.error) { throw "Execution failed in '$($run.data.resultData.lastNodeExecuted)': $($run.data.resultData.error.message)" }
    $packages = $run.data.resultData.runData.'Normalize and pack'[0].data.main[0] | ForEach-Object { $_.json }
    foreach ($p in $packages) {
        $jobs = @($p.jobs)
        $withHtml = @($jobs | Where-Object { $_.description -match '<[a-zA-Z/][^>]*>' }).Count
        $noDate = @($jobs | Where-Object { -not $_.published_at }).Count
        "{0,-24} jobs={1,4}  html={2}  no_date={3}  error={4}" -f $p.source, $jobs.Count, $withHtml, $noDate, ($p.error ?? '-')
    }
    $sample = @($packages | ForEach-Object { $_.jobs } | Where-Object { $_ })[0]
    if ($sample) {
        "`nSample: " + (($sample | Select-Object source_job_id, company, title, url, published_at, location_raw, job_type, salary_raw | ConvertTo-Json -Compress))
        "Description starts: " + ($sample.description.Substring(0, [Math]::Min(160, $sample.description.Length)) -replace "`n", ' | ')
    }
}
finally { Pop-Location }
