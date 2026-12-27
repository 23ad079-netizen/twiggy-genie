$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$node = Join-Path $root 'probes\phase-1\node_modules\node-win-x64\bin\node.exe'
$ca = Join-Path $env:LOCALAPPDATA 'TwiggyGenie\certs\cacert.pem'
if (!(Test-Path -LiteralPath $ca -PathType Leaf) -or !(Test-Path -LiteralPath $node -PathType Leaf)) {
  throw 'Stop. Missing CA or isolated Node.'
}
if (Get-ChildItem Env: | Where-Object { $_.Name -match '^(PG|NEON_|TWIGGY_BOOTSTRAP|TWIGGY_SEED_RECOVERY|NODE_OPTIONS|NODE_TLS_REJECT_UNAUTHORIZED)' -and $_.Value }) {
  throw 'Stop. Use a fresh terminal without database or Node overrides.'
}
function Read-TwiggyPrivateValue([string]$Prompt) {
  $secret = Read-Host $Prompt -AsSecureString
  $ptr = [IntPtr]::Zero
  try {
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim()
  } finally {
    if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
    $secret.Dispose()
  }
}
$previous = $env:NODE_EXTRA_CA_CERTS
try {
  $env:NODE_EXTRA_CA_CERTS = $ca
  & $node -e "if(process.version!=='v24.24.0'||!require('node:tls').getCACertificates('extra').length)process.exit(1)"
  if ($LASTEXITCODE) { throw 'Stop. Node version or CA check failed.' }
  $env:NEON_DIRECT_HOST = Read-TwiggyPrivateValue 'Previously verified direct hostname only'
  $env:NEON_DIRECT_URL = Read-TwiggyPrivateValue 'Direct twiggy_genie_owner PostgreSQL URL only'
  if ((Read-Host 'Type SEED-ONCE to authorize this single attempt on twiggy-genie-staging production') -cne 'SEED-ONCE') {
    throw 'Cancelled before connection.'
  }
  $env:TWIGGY_SEED_RECOVERY = 'one-attempt-7b'
  & $node (Join-Path $PSScriptRoot 'hosted-seed-recovery.mjs')
  $code = $LASTEXITCODE
} finally {
  Remove-Item Env:NEON_DIRECT_URL,Env:NEON_DIRECT_HOST,Env:TWIGGY_SEED_RECOVERY -ErrorAction SilentlyContinue
  $env:NODE_EXTRA_CA_CERTS = $previous
}
Write-Output "Exit code $code"
exit $code
