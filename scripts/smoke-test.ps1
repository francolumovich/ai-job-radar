# E0 smoke test: sends the sample posting to Ollama with the JSON schema and checks the reply.
# Usage (PowerShell 7+): ./scripts/smoke-test.ps1 -Model qwen3:4b [-BaseUrl http://localhost:11434] [-SamplePath samples/job-sample.json]
param(
    [Parameter(Mandatory = $true)][string]$Model,
    [string]$BaseUrl = "http://localhost:11434",
    [string]$SamplePath = "samples/job-sample.json"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

$schemaText = Get-Content -Raw "$root/schemas/extraction.schema.json"
$schema = $schemaText | ConvertFrom-Json -AsHashtable
$sample = Get-Content -Raw "$root/$SamplePath" | ConvertFrom-Json
$posting = "Title: $($sample.title)`nCompany: $($sample.company)`nLocation: $($sample.location_raw)`n`n$($sample.description)"
$prompt = (Get-Content -Raw "$root/prompts/extraction.v1.md").Replace("{{SCHEMA}}", $schemaText).Replace("{{POSTING}}", $posting)

$body = @{
    model    = $Model
    messages = @(@{ role = "user"; content = $prompt })
    stream   = $false
    think    = $false
    format   = $schema
    options  = @{ temperature = 0 }
} | ConvertTo-Json -Depth 20

$sw = [Diagnostics.Stopwatch]::StartNew()
$response = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/chat" -ContentType "application/json" -Body $body -TimeoutSec 600
$sw.Stop()

$content = $response.message.content
Write-Host "Model: $Model  |  Wall time: $([math]::Round($sw.Elapsed.TotalSeconds, 1)) s"
Write-Host "Raw reply:`n$content`n"

$valid = Test-Json -Json $content -Schema $schemaText -ErrorAction SilentlyContinue
Write-Host "Valid against schema: $valid"
if (-not $valid) { exit 1 }

$result = $content | ConvertFrom-Json
if (-not $sample.expected -or @($sample.expected.PSObject.Properties).Count -eq 0) {
    Write-Error "The sample has no 'expected' fields to compare; check the sample file."
}
$failures = @()
foreach ($field in $sample.expected.PSObject.Properties.Name) {
    $got = $result.$field
    $want = $sample.expected.$field
    $ok = "$got" -eq "$want"
    if (-not $ok) { $failures += "$field (expected '$want', got '$got')" }
    Write-Host ("  {0,-20} expected={1,-8} got={2,-8} {3}" -f $field, $want, $got, ($(if ($ok) { "OK" } else { "MISMATCH" })))
}
if ($failures.Count -gt 0) {
    Write-Host "`nSchema OK, but $($failures.Count) field(s) differ. This is a quality signal for E5, not an E0 failure."
} else {
    Write-Host "`nAll expected fields match."
}
