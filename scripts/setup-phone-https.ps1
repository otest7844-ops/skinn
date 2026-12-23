param(
  [string]$LanIp
)

$ErrorActionPreference = 'Stop'
$mkcert = Get-Command mkcert -ErrorAction SilentlyContinue
if (-not $mkcert) {
  throw 'mkcert is required. Install it first, then rerun this script.'
}

if (-not $LanIp) {
  $network = Get-NetIPConfiguration |
    Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } |
    Select-Object -First 1
  $LanIp = $network.IPv4Address |
    Where-Object { $_.IPAddress -notmatch '^169\.254\.' } |
    Select-Object -First 1 -ExpandProperty IPAddress
}

if (-not $LanIp) {
  throw 'Could not detect the PC Wi-Fi IPv4 address. Pass it as -LanIp.'
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$certificateDirectory = Join-Path $repoRoot '.local-certs'
$certificatePath = Join-Path $certificateDirectory 'phone-cert.pem'
$keyPath = Join-Path $certificateDirectory 'phone-key.pem'
New-Item -ItemType Directory -Force -Path $certificateDirectory | Out-Null

& $mkcert.Source -install
if ($LASTEXITCODE -ne 0) {
  throw 'mkcert could not install its local certificate authority.'
}

& $mkcert.Source -cert-file $certificatePath -key-file $keyPath $LanIp localhost 127.0.0.1 ::1
if ($LASTEXITCODE -ne 0) {
  throw 'mkcert could not generate the HTTPS certificate.'
}

$caRoot = (& $mkcert.Source -CAROOT).Trim()
if ($LASTEXITCODE -ne 0) {
  throw 'Could not locate the mkcert certificate authority.'
}
Copy-Item (Join-Path $caRoot 'rootCA.pem') (Join-Path $certificateDirectory 'rootCA.pem') -Force

Write-Output "HTTPS certificate created for $LanIp."
Write-Output "Install $certificateDirectory\rootCA.pem on the phone and trust it."
Write-Output "Then set `$env:USE_PHONE_HTTPS = '1', restart Vite, and open https://<PC-Wi-Fi-IP>:5173."
