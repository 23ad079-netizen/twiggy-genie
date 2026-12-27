param([ValidateSet('clean','resume')][string]$Mode='clean')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..\..')).Path
$exe=(Resolve-Path -LiteralPath 'probes\phase-1\node_modules\node-win-x64\bin\node.exe').Path
$previousCA=$env:NODE_EXTRA_CA_CERTS
try {
  $env:NODE_EXTRA_CA_CERTS=(Resolve-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'TwiggyGenie\certs\cacert.pem')).Path
  & $exe -e "if(process.version!=='v24.24.0'||!require('node:tls').getCACertificates('extra').length) process.exit(1)"
  if ($LASTEXITCODE -ne 0) {throw 'Wrong local runtime or CA'}
  & $exe tests/checkpoint-h/private/owner.mjs $Mode
  if ($LASTEXITCODE -ne 0) {throw 'Stop. Do not rerun.'}
} finally {
  $env:NODE_EXTRA_CA_CERTS=$previousCA
}
