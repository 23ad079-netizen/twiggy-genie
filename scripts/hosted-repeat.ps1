param([switch]$Pooled)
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
if ($Pooled -and $env:TWIGGY_REMOTE) { throw 'Stop. Use a clean terminal.' }
$previous = $env:NODE_EXTRA_CA_CERTS
try {
  $env:NODE_EXTRA_CA_CERTS = $ca
  & $node -e "if(process.version!=='v24.24.0'||!require('node:tls').getCACertificates('extra').length)process.exit(1)"
  if ($LASTEXITCODE) { throw 'Stop. Node version or CA check failed.' }
  $env:NEON_DIRECT_HOST = Read-TwiggyPrivateValue 'Previously verified direct hostname only'
  if ($Pooled) {
    $poolHost = Read-TwiggyPrivateValue 'Pooled hostname only (pooling ON)'
    if ($env:NEON_DIRECT_HOST -cnotmatch '^ep-[a-z0-9-]+(\.[a-z0-9-]+)+\.neon\.tech$' -or
        $env:NEON_DIRECT_HOST -match '-pooler\.' -or
        $poolHost -cne ($env:NEON_DIRECT_HOST -replace '^([^.]+)\.', '$1-pooler.')) {
      throw 'Stop. Check the direct and pooled hostnames for this branch.'
    }
    $encoded = [Uri]::EscapeDataString((Read-TwiggyPrivateValue 'Rotated twiggy_runtime password only'))
    if (!$encoded) { throw 'Stop. Empty password.' }
    $env:NEON_POOL_URL = 'postgresql://twiggy_runtime:' + $encoded + '@' + $poolHost + '/twiggy_genie?sslmode=verify-full&channel_binding=require'
    $env:TWIGGY_REMOTE = 'approved-7b'
    & $node (Join-Path $PSScriptRoot 'hosted-check.mjs')
  } else {
    $env:NEON_DIRECT_URL = Read-TwiggyPrivateValue 'Direct twiggy_genie_owner PostgreSQL URL only'
    & $node (Join-Path $PSScriptRoot 'hosted-repeat.mjs')
  }
  $code = $LASTEXITCODE
} finally {
  Remove-Item Env:NEON_DIRECT_URL,Env:NEON_DIRECT_HOST -ErrorAction SilentlyContinue
  if ($Pooled) {
    Remove-Variable encoded,poolHost -ErrorAction SilentlyContinue
    Remove-Item Env:NEON_POOL_URL,Env:TWIGGY_REMOTE -ErrorAction SilentlyContinue
  }
  $env:NODE_EXTRA_CA_CERTS = $previous
}
Write-Output "Exit code $code"
exit $code
