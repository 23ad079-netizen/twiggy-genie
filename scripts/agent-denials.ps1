$ErrorActionPreference = 'Stop'
$ca = Join-Path $env:LOCALAPPDATA 'TwiggyGenie\certs\cacert.pem'
if (!(Test-Path -LiteralPath $ca -PathType Leaf)) { throw 'Missing verified CA bundle' }
if (Get-ChildItem Env: | Where-Object { $_.Name -match '^PG' -and $_.Value }) {
  throw 'Stop. Use a clean session without PostgreSQL environment overrides.'
}
$psql = Join-Path $env:ProgramFiles 'PostgreSQL\18\bin\psql.exe'
if (!(Test-Path -LiteralPath $psql -PathType Leaf)) { throw 'PostgreSQL 18 client missing.' }
$masked = Read-Host 'Verified direct hostname only' -AsSecureString
$ptr = [IntPtr]::Zero
try {
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($masked)
  $endpoint = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim()
  if ($endpoint -cnotmatch '^ep-[a-z0-9-]+(\.[a-z0-9-]+)+\.neon\.tech$' -or $endpoint -match '-pooler\.') {
    throw 'Stop. Direct Neon host required.'
  }
  $env:PGHOST = $endpoint
  $env:PGSSLMODE = 'verify-full'
  $env:PGSSLROOTCERT = $ca
  $env:PGGSSENCMODE = 'disable'
  $env:PGCONNECT_TIMEOUT = '15'
  $options = @('-X','-W','-p','5432','-U','twiggy_runtime','-d','twiggy_genie','-v','ON_ERROR_STOP=1','-P','pager=off','-A')
  if ((Read-Host 'Confirm exact project and branch by typing twiggy-genie-staging/production') -cne 'twiggy-genie-staging/production') {throw 'Stopped'}
  $check = Join-Path $PSScriptRoot 'agent-denials.sql'
  if ((Get-FileHash $check).Hash -ne '51d969cff90041f13b7023b4d9dd7fd4b54e66a05e885289b064961b71eee200') {throw 'Check changed'}
  & $psql @options -f $check
  $code = $LASTEXITCODE
} finally {
  if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
  $masked.Dispose()
  Remove-Variable endpoint -ErrorAction SilentlyContinue
  Remove-Item Env:PGHOST,Env:PGSSLMODE,Env:PGSSLROOTCERT,Env:PGGSSENCMODE,Env:PGCONNECT_TIMEOUT -ErrorAction SilentlyContinue
}
Write-Output "Exit code $code"
exit $code
