# Hosted smoke: health, CORS, SPA withdraw strings, withdraw route gated.
# Free API may take 30-60s to wake.
$ErrorActionPreference = "Stop"
$api = "https://purchase-approval-api-6q3n.onrender.com"
$web = "https://purchase-approval-web-6q3n.onrender.com"

Write-Host "Waking API..."
$health = (curl.exe -sS "$api/health" | Out-String).Trim()
if ($health -notmatch '"status"\s*:\s*"ok"') { throw "Health failed: $health" }
Write-Host "OK health"

$html = curl.exe -sS "$web/" | Out-String
if ($html -notmatch "Nara") { throw "Web did not return Nara HTML" }
$jsPath = ([regex]::Match($html, 'src="(/assets/[^"]+\.js)"')).Groups[1].Value
if (-not $jsPath) { throw "SPA asset path not found" }
$bundle = curl.exe -sS "$web$jsPath" | Out-String
foreach ($s in @("WITHDRAWN", "Needs revise", "Withdraw")) {
  if ($bundle -notlike "*$s*") { throw "SPA missing $s" }
  Write-Host "OK SPA has $s"
}

$corsHeaders = curl.exe -sS -D - -o NUL -X OPTIONS "$api/api/v1/auth/login" `
  -H "Origin: $web" `
  -H "Access-Control-Request-Method: POST" `
  -H "Access-Control-Request-Headers: content-type,authorization" | Out-String
if ($corsHeaders -notmatch [regex]::Escape("access-control-allow-origin: $web")) {
  throw "CORS missing for web origin"
}
Write-Host "OK CORS"

$withdraw = (curl.exe -sS -w "|%{http_code}" -X POST "$api/api/v1/purchase-requests/x/withdraw" | Out-String).Trim()
if ($withdraw -notmatch "UNAUTHORIZED" -or $withdraw -notmatch "\|401") {
  throw "withdraw should be 401 without auth: $withdraw"
}
Write-Host "OK withdraw route (401)"

Write-Host ""
Write-Host "Smoke passed."
Write-Host "Log in: $web/login"
Write-Host "Create roles on /users (Admin or Boss). Do not run local db:seed against Supabase."
