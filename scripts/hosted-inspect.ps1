[CmdletBinding(DefaultParameterSetName='Inspect')]
param(
  [Parameter(ParameterSetName='Prepare')][switch]$PrepareRuntime,
  [Parameter(ParameterSetName='Recover')][switch]$RecoverRuntime,
  [Parameter(ParameterSetName='Enable')][switch]$EnableAfterRotation
)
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
  $options = @('-X','-W','-p','5432','-U','twiggy_genie_owner','-d','twiggy_genie','-v','ON_ERROR_STOP=1','-P','pager=off','-A')
  if (!$PrepareRuntime -and !$RecoverRuntime -and !$EnableAfterRotation) {
    & $psql @options -f (Join-Path $PSScriptRoot 'hosted-inspect.sql')
  } else {
    if ($env:TWIGGY_DISPOSABLE) { throw 'Stop. Use a clean session.' }
    $confirm = if ($EnableAfterRotation) { 'RUNTIME-RESET-APPLIED' } elseif ($RecoverRuntime) { 'RECOVER-NOLOGIN' } else { 'PREPARE-NOLOGIN' }
    if ((Read-Host "Type $confirm only for twiggy-genie-staging / production") -cne $confirm) {
      throw 'Cancelled before connection.'
    }
    $file = Join-Path $PSScriptRoot 'runtime-grants.sql'
    if ((Get-FileHash -LiteralPath $file).Hash -ne 'DC246E5606A549FF82C3AAFFDBFAE7508BFB33A8E75539FADE3A28D8C71CD7CF') {
      throw 'Stop. Reviewed grant file changed.'
    }
    # The outer transaction includes the grants. Read back only after COMMIT returns.
    $grants = (Get-Content -LiteralPath $file -Raw) -replace '(?m)^(BEGIN|COMMIT);\r?$', ''
    $before = @'
BEGIN;
SET LOCAL search_path=pg_catalog,public;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='12s';
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_database WHERE datname=current_database()
    AND current_database()='twiggy_genie' AND current_user='twiggy_genie_owner'
    AND current_user=session_user AND pg_get_userbyid(datdba)=current_user
    AND current_setting('server_version_num')::int/10000=18
    AND current_setting('is_superuser')='off') THEN RAISE EXCEPTION 'Wrong owner or database'; END IF;
  IF NOT (SELECT rolcreaterole FROM pg_roles WHERE rolname=current_user)
    THEN RAISE EXCEPTION 'Owner lacks CREATEROLE. Stop'; END IF;
  IF (SELECT count(*) FROM public.twiggy_migrations)<>6 OR
     (SELECT count(*) FROM public.restaurants)<>120 OR (SELECT count(*) FROM public.dishes)<>3000 OR
     (SELECT count(*) FROM public.seed_runs)<>1 OR NOT EXISTS(SELECT FROM public.seed_runs
       WHERE source_digest='e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6')
    THEN RAISE EXCEPTION 'Unexpected staging catalogue'; END IF;
END $guard$;
'@
    $existing = @'
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles r WHERE rolname='twiggy_runtime'
    AND NOT (rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
    AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid)
    AND EXISTS(SELECT FROM pg_auth_members WHERE roleid=r.oid AND member=current_user::regrole AND admin_option)
    AND NOT EXISTS(SELECT FROM pg_auth_members WHERE roleid=r.oid AND (member<>current_user::regrole OR inherit_option OR set_option))
    AND NOT EXISTS(SELECT FROM pg_stat_activity WHERE usesysid=r.oid)
    AND NOT EXISTS(SELECT FROM pg_shdepend WHERE refclassid='pg_authid'::regclass AND refobjid=r.oid AND deptype='o'))
    THEN RAISE EXCEPTION 'Stop. Missing or unexpected runtime role'; END IF;
END $guard$;
'@
    $after = @'
DO $guard$
BEGIN
  IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='twiggy_runtime' AND NOT rolcanlogin
    AND NOT (rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls))
    OR EXISTS(SELECT FROM pg_auth_members WHERE member='twiggy_runtime'::regrole)
    OR has_database_privilege('twiggy_runtime',current_database(),'CREATE,TEMP')
    OR has_schema_privilege('twiggy_runtime','public','CREATE')
    OR has_column_privilege('twiggy_runtime','public.restaurants','name','UPDATE')
    OR has_column_privilege('twiggy_runtime','public.dishes','price','UPDATE')
    OR has_column_privilege('twiggy_runtime','public.quote_envelopes','ciphertext','SELECT')
    OR has_table_privilege('twiggy_runtime','public.twiggy_migrations','INSERT,UPDATE,DELETE')
    OR NOT has_table_privilege('twiggy_runtime','public.users','INSERT')
    OR NOT has_column_privilege('twiggy_runtime','public.cart_items','quantity','UPDATE')
    OR NOT has_table_privilege('twiggy_runtime','public.orders','INSERT')
    THEN RAISE EXCEPTION 'Runtime privilege check failed'; END IF;
END $guard$;
SELECT rolname,rolcanlogin,rolinherit,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,
 (SELECT count(*) FROM pg_auth_members WHERE member=r.oid) AS memberships
 FROM pg_roles r WHERE rolname='twiggy_runtime';
'@
    $inspect = Join-Path $PSScriptRoot 'hosted-inspect.sql'
    if ($EnableAfterRotation) {
      $enabled = $after.Replace('AND NOT rolcanlogin','AND rolcanlogin')
      & $psql @options -c $before -c $existing -c $after -c 'ALTER ROLE twiggy_runtime LOGIN' -c $enabled -c 'COMMIT' -f $inspect
    } else {
      $bytes = New-Object byte[] 32
      $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
      try {
        $rng.GetBytes($bytes)
        $env:TWIGGY_DISPOSABLE = [BitConverter]::ToString($bytes).Replace('-','')
        $mode = if ($PrepareRuntime) { 'create_new=true' } else { 'create_new=false' }
        if ($RecoverRuntime) { $before += [Environment]::NewLine + $existing }
        $tempSql = Join-Path $PSScriptRoot 'runtime-temporary.sql'
        & $psql @options -v VERBOSITY=sqlstate -v $mode -c $before -f $tempSql -c $grants -c $after -c 'COMMIT' -f $inspect
      } finally {
        Remove-Item Env:TWIGGY_DISPOSABLE -ErrorAction SilentlyContinue
        [Array]::Clear($bytes,0,$bytes.Length)
        $rng.Dispose()
      }
    }
  }
  $code = $LASTEXITCODE
} finally {
  if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
  $masked.Dispose()
  Remove-Variable endpoint -ErrorAction SilentlyContinue
  Remove-Item Env:PGHOST,Env:PGSSLMODE,Env:PGSSLROOTCERT,Env:PGGSSENCMODE,Env:PGCONNECT_TIMEOUT -ErrorAction SilentlyContinue
}
Write-Output "Exit code $code"
exit $code
