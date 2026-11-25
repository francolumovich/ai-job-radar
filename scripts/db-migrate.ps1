# Applies pending SQL migrations from db/migrations/ to the app database, in file-name order.
# Each migration runs in a transaction together with its row in schema_migrations, so it applies once or not at all.
# Usage (PowerShell 7+, stack running): ./scripts/db-migrate.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Push-Location $root
try {
    $envFile = Get-Content (Join-Path $root ".env") | Where-Object { $_ -match '^\s*[A-Z_]+=' }
    $vars = @{}
    foreach ($line in $envFile) { $k, $v = $line -split '=', 2; $vars[$k.Trim()] = $v.Trim() }
    $user = $vars["POSTGRES_USER"]
    $db = if ($vars["JOBRADAR_DB"]) { $vars["JOBRADAR_DB"] } else { "jobradar" }

    function Invoke-Psql([string]$sql) {
        $out = $sql | docker compose exec -T postgres psql -U $user -d $db -v ON_ERROR_STOP=1 -q -t -A
        if ($LASTEXITCODE -ne 0) { throw "psql failed (exit $LASTEXITCODE)" }
        return $out
    }

    Invoke-Psql "CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());" | Out-Null
    $applied = @(Invoke-Psql "SELECT version FROM schema_migrations;") | Where-Object { $_ }

    $pending = Get-ChildItem (Join-Path $root "db/migrations") -Filter *.sql | Sort-Object Name |
        Where-Object { $applied -notcontains $_.BaseName }
    if ($pending.Count -eq 0) { Write-Host "No pending migrations."; return }

    foreach ($file in $pending) {
        $body = Get-Content -Raw $file.FullName
        $version = $file.BaseName.Replace("'", "''")
        Invoke-Psql "BEGIN;`n$body`nINSERT INTO schema_migrations (version) VALUES ('$version');`nCOMMIT;" | Out-Null
        Write-Host "Applied $($file.Name)"
    }
}
finally {
    Pop-Location
}
