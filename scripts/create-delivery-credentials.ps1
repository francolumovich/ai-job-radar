# Creates the credentials the workflows use in n8n with fixed ids and NO secrets, so the generated workflows can point to
# them. Franco then opens each one in the n8n UI and fills it in:
#   - "Google Sheets OAuth (radar)": client ID and client secret of an OAuth client (web application), then
#     "Sign in with Google". The organization blocks service account keys, so Sheets uses OAuth (plan-e4.md).
#   - "Gmail SMTP (radar)": user = the Gmail address, password = an app password. Host and port are already set.
#   - "Anthropic API (radar)": the API key. Only needed with EXTRACTION_PROVIDER=anthropic (ADR 0010).
# A credential that already exists is left untouched, so running this again never erases the secrets.
# Usage (PowerShell 7+, stack running): ./scripts/create-delivery-credentials.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

$placeholders = @(
    @{ id = "RadarSheetsOAuth"; name = "Google Sheets OAuth (radar)"; type = "googleSheetsOAuth2Api";
       data = @{ clientId = ""; clientSecret = "" } },
    @{ id = "RadarGmailSmtp01"; name = "Gmail SMTP (radar)"; type = "smtp";
       data = @{ user = ""; password = ""; host = "smtp.gmail.com"; port = 465; secure = $true } },
    @{ id = "RadarAnthropic01"; name = "Anthropic API (radar)"; type = "anthropicApi";
       data = @{ apiKey = ""; url = "https://api.anthropic.com"; header = $false } }
)

Push-Location $root
try {
    $envFile = Get-Content (Join-Path $root ".env") | Where-Object { $_ -match '^\s*[A-Z_]+=' }
    $vars = @{}
    foreach ($line in $envFile) { $k, $v = $line -split '=', 2; $vars[$k.Trim()] = $v.Trim() }

    foreach ($cred in $placeholders) {
        $exists = docker compose exec -T postgres psql -U $vars["POSTGRES_USER"] -d n8n -tA -c "SELECT 1 FROM credentials_entity WHERE id = '$($cred.id)';"
        if ("$exists".Trim() -eq "1") { Write-Host "Exists, left untouched: $($cred.name)"; continue }
        $json = ConvertTo-Json @(@{ id = $cred.id; name = $cred.name; type = $cred.type; data = $cred.data }) -Depth 5 -Compress
        $json | docker compose exec -T n8n sh -c "cat > /tmp/radar-cred.json"
        docker compose exec -T -e N8N_RUNNERS_BROKER_PORT=5690 n8n n8n import:credentials --input=/tmp/radar-cred.json 2>&1 |
            Where-Object { "$_" -match 'Successfully|Error' }
        docker compose exec -T n8n rm -f /tmp/radar-cred.json
        if ($LASTEXITCODE -ne 0) { throw "Import of $($cred.name) failed" }
        Write-Host "Created (empty): $($cred.name)"
    }
}
finally { Pop-Location }
