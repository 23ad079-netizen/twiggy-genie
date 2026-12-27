# Phase 7B readiness review

**PHASE 7B CORE HOSTED VERIFICATION PASSED — HOSTED CHECKPOINT H REMAINS OPEN**

The owner accepted the hosted core. Phase 7 and H await independent closure. [Local Phase 8](phase-8.md) proceeds under specific authorization. See the [H and T11 ledger](checkpoint-h.md) before any further hosted work. Earlier stop instructions below record historical checkpoints.


Owner-refreshed Neon Free staging dashboard after routing checks, period since December 1, 2026. Compute ACTIVE, recently started, autoscaling 0.25–2 CU. Reported 0.36 CU-hours, 34.58 MB project storage, 1.22 MB history, 4.56 MB transfer and one branch. No displayed change from the earlier readings. Metering can lag. Connection counts unavailable. No cause of resume inferred. The subsequent independent reconciliation supersedes this initial snapshot.

[Final hosted evidence](phase-7b.md) records 18 EVAL, 5 WEB, 10 orders, 11 approvals, 3 cancelled, 7 receipts, 18 events, zero duplicate carts and zero visible idle transactions. The replacement now uses the linked .twiggy/twiggy-review-PaI5H1 stage contains 59 verified files and 263902 bytes. No further deployment authorized. Recheck free headroom, inventory and link to the existing project only. Never create another project, download environment files or use the old linked directory. Repeat public checks only after approval.

**Section 12A PASS · owner completed.** The owner accepted local readiness and manually created the dedicated empty Neon project and database. Do not create another project. Sections 12B and 12C are authorized for this dedicated Neon target only, with owner-operated credential steps. [Current checkpoint](phase-7b-neon.md) records direct preflight PASS and records six migrations followed by seed failure. Owner inspection PASS confirmed six hashes and 0/0/0. Hosted seed-only recovery and fresh post-commit verification PASS. Step 4 failed at identity, exit 1. Second attempt failed before connection at configuration/direct-tls, exit 1. Corrected hosted retest and independent verification PASS, exit 0. All three pooled runs passed, including observed suspension recovery. Dedicated Hobby production deployment READY. Sections 15–16 authorized. See [current evidence](phase-7b.md).

## 1–4. Acceptance, accounts and proposed staging

The owner accepted the eight local tools, schemas, both protocol eras, SDK and Inspector, authentication, parity, guardrails, 15/15 rehearsal, 229/229 transport disposal and prior regressions. All 31 Phase 7A manifest entries matched **before edits**. Historical artifacts remain intact. The [roadmap](../IMPLEMENTATION_ROADMAP.md) and [traceability](../REQUIREMENT_TRACEABILITY.md) record this decision.

| Evidence | Status | What is established |
|---|---|---|
| Windows staging copy | PASS · owner executed | Node v24.24.0 and npm 11.13.0. Isolated npm ci installed 159 packages in 17 seconds. All four workspaces, production Vite build and two-file browser scan passed. Entry import returned `function 6`, confirming access to six migrations. Original development workspace preserved. |
| Neon Free | PASS · owner dashboard | $0/month. PostgreSQL 18 and AWS Asia Pacific 1 (Singapore) available. Scale-to-zero supported. Storage 1 GB, compute 100 CU-hours and 10 branches per project. Autoscaling up to 2 CU. Observed compute 0 CU-hours, storage 0.03 GB and network transfer 0 GB. These usage readings predate staging creation. |
| Vercel Hobby | PASS · owner dashboard | Rolling 30 days. The historical headroom supported the proposed bounded verification workload. These are Function and Fluid readings, independent of Daemon usage. |
| Outstanding | Section 16 | Baseline recorded. Liveness corrected. Delayed usage remains open. |
| Neon staging | PASS · owner report | twiggy-genie-staging, database twiggy_genie, PostgreSQL 18, AWS Asia Pacific 1 (Singapore), Free. PostgreSQL only. No paid services or billing activation. Reported empty at creation. No independent remote inspection. Repofolio untouched. |
| Vercel staging | READY | Linked and deployed once. See §14C. |

### Vercel owner snapshot · rolling 30 days

| Metric | Observed usage | Displayed allowance |
|---|---:|---:|
| Function invocations | 0 | 1,000,000 |
| Function duration | 0 | 100 GB-hours |
| Fluid provisioned memory | 0 | 360 GB-hours |
| Fluid active CPU | 0 seconds | 4 hours |
| Fast Data Transfer | 15.92 MB | 100 GB |
| Fast Origin Transfer | 8.06 MB | 10 GB |
| CDN requests | 821 | 1,000,000 |
| Build time | 45 seconds | 100 hours |
| Deployment storage | 14.21 MB | 10 GB |
| Functions storage | 2.51 MB | 10 GB |
| Billable build minutes | 0 seconds | Not reported |
| Build CPU usage | 18 minutes | No limit displayed |

The owner supplied these results. No dashboard was accessed or installation repeated for this update. Refresh usage before an authorized test batch.

## 5. Deployment audit

**PASS locally.** [vercel.json](../vercel.json) selects Vite, a locked npm install including development and optional build packages, npm run build, apps/web/dist, one sin1 function, 30 seconds and explicit inclusion of packages/db/migrations/**. [Node entry](../api/index.mjs) loads the compiled Express app and reuses one bounded pg pool per warm environment. It refuses disabled configuration, direct credentials or bootstrap mode with a generic JSON 503. No runtime migration, seed, model, persistent session registry or background worker. Node 24.x is the package engine and [supported by Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions). The actual platform patch, build tracing and [function duration](https://vercel.com/docs/functions/configuring-functions/duration) remain unverified.

Ordered rewrites send /mcp and its subpaths, /health/* and /api/* to /api/index before the SPA fallback. Local tests check the actual configuration, two real health endpoints, JSON 404s for unknown reserved paths, 401 bearer challenge, 403 Origin, 405 unsupported verbs, malformed/version errors and negotiation before an HTML fallback. Confirm that the public proxy preserves the original request path, headers, body, cookies, streaming and aborts. Static assets and client deep links still require public testing. The web build is the existing shell.

## 6–7. Database, grants, TLS and pooling

**PASS locally.** [Bootstrap](../scripts/hosted-bootstrap.mjs) prevalidates the original data before database writes. [Migrations](../packages/db/migrate.ts) compare ordered Drizzle journal versions and hashes under a transaction advisory lock. The six existing migrations applied on disposable PostgreSQL 18.4. A mismatched migration history must stop the run. [Seed](../packages/db/seed.ts) validates the four source JSON/CSV hashes, cross-format values, ordered IDs, 25 dishes per restaurant and relationships. Drizzle stages inserts in one transaction with locked seed and catalogue tables, verifies every row and records the source digest. The migration and seed transactions are separate. A failed seed can leave applied schema but cannot leave a partial import. Rerunning on unchanged data is idempotent. Catalogue edits cause drift rejection, never silent overwrite. Source digest `e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6` covers 120 restaurants and 3,000 dishes. No dataset or intent edits.

The [runtime grants](../scripts/runtime-grants.sql) are the exact reviewed SQL. The SQL-created restricted role is active with zero inbound memberships. Do not recreate it. [Neon documents administrative membership for default console-created roles](https://neon.com/docs/manage/roles). Do not use a dashboard-created administrator for runtime.

| Actual use | Minimum access prepared |
|---|---|
| Readiness, grants, catalogue, cart, order and receipt reads | SELECT on named tables, including twiggy_migrations and seed_runs. No migration or seed writes. |
| Identity, rate limits and Commerce | INSERT on specific mutable tables. Column-limited UPDATE for profiles, grant revocation, cart state/version/policy, quantities and observed prices, quote state/use time, order status/deadline and receipt completion. No price, total, user state, order item or history edits. |
| Locking reads | UPDATE(updated_at) on restaurants, dishes, users and rate_events for [PostgreSQL row locking](https://www.postgresql.org/docs/current/sql-select.html). This is real column write authority, so the credential must remain private. |
| Removal and guard triggers | DELETE only on cart_items, rate_events and quote_envelopes. The confirmation trigger needs SELECT on two envelope key columns. No ciphertext read, agent turn access or schema creation. |

The [role test](../tests/mcp/role.mjs) creates a unique local NOLOGIN role, substitutes only the disposable database and role identifiers in the grant file, then executes SET LOCAL ROLE after BEGIN in each application transaction. The test owner handles fixtures and independent observations only. Nine operations returned SQLSTATE 42501, covering persistent, temporary and schema DDL, protected writes, deletion, migration changes and ciphertext access. The expanded run completed 774 restricted transactions, 315/315 transport disposals and zero disposal failures. The role and database were removed. This proves query permission coverage locally. See the hosted results below.

[Connection policy](../packages/db/neon.mjs) checks an independently selected direct hostname, exact derived pooler hostname, database, separate usernames, port, query keys and TLS flags. Reject mixed direct/pooled settings. Hostname pinning is an operator check, not a provider project lookup. Confirm project ID and branch in the dashboard separately. The driver receives verified TLS with explicit server name, certificate verification and channel binding enabled. Do not disable certificate checks. Direct pool maximum 1, runtime maximum 2 per instance, minimum 0, connect timeout 5 s, idle 4 s, client query 12 s. [Transactions](../packages/db/pool.ts) set local statement 9 s, lock 2 s and idle transaction 10 s limits. These do not impose a total transaction deadline. Multiple warm instances multiply the cap. A frozen instance may delay idle cleanup. Check saturation and stale sockets at H. [Neon pooling guidance](https://neon.com/docs/connect/connection-pooling).

## 8. Environment and secret boundary

| Scope | Names and required values |
|---|---|
| Vercel Production environment of the **isolated staging project only** | TWIGGY_HOSTED=enabled, PUBLIC_ORIGIN=exact stable HTTPS origin without path or trailing slash, NEON_DIRECT_HOST=direct hostname only, NEON_POOL_URL=restricted pooled TLS connection string marked Secret (formerly Sensitive), EVAL_ENABLED=true, SESSION_TTL=43200, TOKEN_TTL=7200. Entry forces NODE_ENV=production. |
| Private direct operator process only | NEON_DIRECT_HOST, NEON_DIRECT_URL, TWIGGY_BOOTSTRAP=approved-7b (historical only, use hosted-repeat.ps1 for Step 4). Never put the direct URL or bootstrap flag in Vercel. |
| Private pooled test process only | NEON_DIRECT_HOST, NEON_POOL_URL, TWIGGY_REMOTE=approved-7b. Public client needs only TWIGGY_REMOTE_ORIGIN and TWIGGY_REMOTE. |
| Excluded | Never use VITE_ for secrets. No model or quote encryption keys needed for this gate. No credentials in reports, repository, command arguments, screenshots or chat. |

The configuration actually used by Express enforces HTTPS in production. Production sessions use __Host-twiggy, Secure, HttpOnly, SameSite=Strict, path / and CSRF validation. The unauthenticated evaluator mint accepts the approved profile and returns only token. /mcp always checks the bearer before dispatch. A supplied Origin must match exactly. Digest, MCP audience, credential purpose, parent validity, expiry, revocation and account state are checked. The separate future inference environment schema is not called by this entry.

The browser scan passed on both generated files. [.vercelignore](../.vercelignore) excludes local database and probe folders, environment files, keys, dumps, reports, tests, datasets and operator utilities. Ignore patterns alone cannot protect unrecognized filenames. [Stage upload](../scripts/stage-upload.mjs) copies only the [59 hashed files](phase-7b-upload.sha256) into a fresh empty temporary directory. It rejects changed content, symlink targets, disallowed names and selected secret patterns. Review the list manually too. It contains package/workspace and build configuration, runtime sources, client shell, migration journal and SQL, plus web build and bundle scripts. It omits the bootstrap, dataset, probes, tests, private evidence and operator role SQL. The allowlist is the intended source copy. Production build completed. Runtime file access remains open.

## 9–11. Dependencies, verification and corrections

All local commands use the workspace root and isolated Node from §12. [Audit](phase-7b-audit.txt) and [regression log](phase-7b-verification.txt) preserve the observed results.

| Command or check | Exit | Evidence |
|---|---:|---|
| Phase 7A file checks and node --check on entry, Neon, bootstrap, hosted check, upload and remote runner | 0 | 31 original hashes before edits and 59 current upload hashes verified |
| npm run verify | 0 | Nested typecheck, lint, format:check, build, test:contracts, test:support, test:seed, test:integrity -- --installed each 0. 73 unchanged baseline hashes, new trace pin, installed workspace and direct versions checked. |
| npm run db:start, db:migrate, db:seed | 0 each | Dedicated local cluster and unchanged dev seed |
| npm run test:catalogue, test:cart, test:policy, test:checkout, test:lifecycle, test:db, test:auth, test:token | 0 each | Including verify, 73 Vitest and 126 prior checks/groups. Rollback, session replacement, reconnection and history regressions passed. |
| npm run test:mcp, npm run inspect:mcp, npm run db:stop | 0 each | Modern and legacy, original 15/15 rehearsal, 229/229 disposals, Inspector, 11 disposable removals and no postmaster PID or Inspector files |
| node scripts/database.mjs readiness between dedicated start and stop | 0 | [Initial role check](phase-7b-role.txt), then [expanded restricted run](phase-7b-restricted.txt) with public-case variant on loopback only. Separate disposable cleanup in each. |
| node scripts/stage-upload.mjs and staged npm run build with installed parent dependencies | 0 | [Build log](phase-7b-stage-build.txt), 59 source files, browser scan, function import and six migrations. Reused installed packages and workspace links. |
| npm ci --dry-run --offline --include=dev --include=optional --ignore-scripts --no-audit --no-fund --cpu=x64 with --os=win32 and --os=linux | 0 each | [Dry runs](phase-7b-install.txt). Windows 159 planned packages. Generic Linux omitted libc-specific binaries on Windows. [Linux with --libc=glibc](phase-7b-glibc.txt) planned 157 including GNU Rolldown, Lightning CSS and Linux TypeScript. Neither dry run created node_modules. |

**PASS · Windows clean installation and staged build.** The owner subsequently ran the real installation in isolation as recorded in §§1–4. The earlier dry-run logs are historical evidence. Vercel completed its locked installation and production build. Original public liveness returned 400 and the replacement returned 200.

**FAIL** · No outstanding failed local gate. Corrections made during review include the following.

- The old URL check allowed any Neon project, database and role. It now pins target and roles, rejects insecure or duplicated options and checks database, user and PostgreSQL major before migration. A valid but incorrect pair of operator inputs is still possible. Verify the dashboard separately.
- The prior permission proposal granted broad updates and envelope reads. Column grants and denial tests replaced it. A runtime login created through ordinary dashboard defaults could be overprivileged.
- Unknown reserved paths could receive HTML. Express now returns JSON 404 for unhandled API, health and MCP paths and routing includes MCP subpaths. Invalid function configuration fails closed without returning detailed errors.
- The earlier root-directory upload depended on exclusions and implicit install behavior. The staging copy is now explicit and hash-pinned, with a frozen install command. The previous remote smoke lacked a complete public rehearsal. A guarded public mode now shares the cases and uses a genuinely closed restaurant instead of changing live stock.
- Residual risks include production build tracing of generated dist and migration files, Vercel path/body handling, IP attribution for rate limits behind a proxy, function duration, database wake latency, aggregate pool count, public access protection, and the account decisions below. All require provider evidence.

## 12. Owner controls and Neon setup

### A. PASS · completed by the owner

The owner authorized and completed creation of **twiggy-genie-staging** and **twiggy_genie** as recorded above. No provisioning step remains in §12A. Use only this project. Never select Repofolio, an unrelated branch or a new project.

### Neon complete · [final evidence](phase-7b-neon.md) · continue at §13

The owner authorized §§12B–12C subject to applicable restrictions. The supplied brief lists Neon as an option and requires seeding. The [dataset README](../README.md) instructs use in the Commerce API. No prohibition on this private, access-controlled hackathon catalogue was found in these materials or the [public competition rules](https://acciojob.com/aiopen/rules). No separate organizer permission was obtained. Stop if additional binding restrictions prohibit this use. Keep the archive private. Only the catalogue goes into this database.

Step 1 of the [Neon verification record](phase-7b-neon.md) passed locally. Step 2 PASS (owner-operated Windows PowerShell 7). twiggy-genie-staging / production / twiggy_genie, PostgreSQL 18.7 (70668ff2). Login twiggy_genie_owner, owns database true, password used true, superuser off. SSL true, OpenSSL TLSv1.3, TLS_AES_256_GCM_SHA384, 256 bits. Public relations 0, routines 0, runtime role absent. Exit 0.

The system trust store failed certificate verification. The successful psql run used PGSSLMODE=verify-full, PGGSSENCMODE=disable and PGSSLROOTCERT=$env:LOCALAPPDATA\TwiggyGenie\certs\cacert.pem from https://curl.se/ca/cacert.pem. The assumed neondb_owner login was incorrect. Authentication succeeded with twiggy_genie_owner. Node uses NODE_EXTRA_CA_CERTS at startup with explicit TLS server name and rejectUnauthorized enabled. No change to loopback configuration, pooled identity or runtime grants. Do not repeat provisioning or installation.

### Local preparation · no remote connection

**Step 1.** From a fresh PowerShell 7 window in the original development workspace, set the local runtime. No installation or access credentials required.

```powershell
Set-Location -LiteralPath 'E:\Project\India ai open\1797832421911-twiggy_genie_v1\twiggy_genie_v1'
$root = (Get-Location).Path
$env:Path = "$(Resolve-Path node_modules/node-win-x64/bin);$env:Path"
```

**Step 2.** Check the compiled migration list and local dataset only. This step was verified locally during this update. It does not call migrate or seed.

```powershell
node --input-type=module -e "import {stage} from './packages/db/dist/seed.js';import {migrations} from './packages/db/dist/migrate.js'; const s=stage(); console.log(migrations.length,s.places.length,s.menu.length,s.source_digest)"
if ($LASTEXITCODE) { throw 'Local validation failed' }
```

Observed exit 0 and `6 120 3000 e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6`. This is local evidence only. Direct verification has since passed.

### B. Authorized · direct connection PASS · recovery and repeat PASS · see [incident](phase-7b-neon.md) before any further action

**Step 3. Verify the existing target privately.** Neon Console → twiggy-genie-staging → production → Postgres database → Databases. Check twiggy_genie, PostgreSQL 18, Singapore, Free and owner twiggy_genie_owner. Compare the project and branch identifiers privately. Record usage and the available recovery window before writing. Stop on any mismatch. No new database or branch is needed.

**Step 4. Prepare the direct session.** Connect → same branch → twiggy_genie → twiggy_genie_owner → pooling OFF. Keep the direct hostname and TLS URL in a private password manager. The hostname must be independently checked against the staging endpoint. No -pooler suffix, protocol, credentials, port or path in the hostname prompt. Do not share the URL or passwords. Use the same root shell from steps 1–2. Run commands individually. The script requires the local source data, not the upload copy.

```powershell
if ($env:NEON_POOL_URL -or $env:NEON_DIRECT_URL) { throw 'Start a fresh PowerShell session' }
$env:NEON_DIRECT_HOST = Read-Host 'Verified staging direct hostname only' -MaskInput
```

**Step 5. Read-only preflight after authorization.** Use the private owner password at the hidden psql prompt. Inspect the TLS connection privately. The query should return twiggy_genie, twiggy_genie_owner, version 18.x and zero existing public tables. Stop on any mismatch or unexpected existing schema. Never disable verification.

```powershell
$env:PGSSLMODE='verify-full'
$env:PGSSLROOTCERT="$env:LOCALAPPDATA\TwiggyGenie\certs\cacert.pem"
$env:PGGSSENCMODE="disable"
psql -X -W -v ON_ERROR_STOP=1 -h $env:NEON_DIRECT_HOST -U twiggy_genie_owner -d twiggy_genie -c '\conninfo' -c "SELECT current_database(),current_user,current_setting('server_version'),(SELECT count(*) FROM pg_tables WHERE schemaname='public') AS existing_tables"
if ($LASTEXITCODE) { throw 'Direct preflight failed' }
```

**Historical steps 6–7 suspended. Do not run either command.** Six migrations reported, seed failed. The [bootstrap command](../scripts/hosted-bootstrap.mjs) performs migration and ingestion together in separate transactions. Do not run with migration-only permission. The approval flag is a software guard and cannot grant permission. Paste the direct TLS URL only into the masked local prompt. This PowerShell function removes the URL and flag even if the command fails.

```powershell
function Invoke-TwiggyStagingBootstrap {
  param([switch]$Repeat)
  $node = '.\probes\phase-1\node_modules\node-win-x64\bin\node.exe'
  $ca = Join-Path $env:LOCALAPPDATA 'TwiggyGenie\certs\cacert.pem'
  if (!(Test-Path $ca -PathType Leaf) -or !(Test-Path $node -PathType Leaf)) { throw 'Stop. Check CA and Node paths.' }
  if ($env:NEON_POOL_URL -or $env:NEON_DIRECT_URL -or $env:TWIGGY_BOOTSTRAP -or $env:PGOPTIONS -or $env:NODE_TLS_REJECT_UNAUTHORIZED -eq '0') { throw 'Stop. Use a clean terminal.' }
  $previousCA = $env:NODE_EXTRA_CA_CERTS
  try {
    $env:NODE_EXTRA_CA_CERTS = $ca
    & $node -e "if (!require('node:tls').getCACertificates('extra').length) process.exit(1)"
    if ($LASTEXITCODE) { throw 'Stop. CA bundle unavailable.' }
    $env:NEON_DIRECT_HOST = (Read-Host 'Verified direct hostname only' -MaskInput).Trim()
    $env:NEON_DIRECT_URL = (Read-Host 'Direct owner PostgreSQL URL only' -MaskInput).Trim()
    $env:TWIGGY_BOOTSTRAP = if ($Repeat) { 'repeat-7b' } else { 'approved-7b' }
    & $node scripts/hosted-bootstrap.mjs
    "Exit code $LASTEXITCODE"
    if ($LASTEXITCODE) { throw 'Stop. Do not retry or reset.' }
  } finally {
    $env:NODE_EXTRA_CA_CERTS = $previousCA
    Remove-Item Env:NEON_DIRECT_URL,Env:NEON_DIRECT_HOST,Env:TWIGGY_BOOTSTRAP -ErrorAction SilentlyContinue
  }
}
Invoke-TwiggyStagingBootstrap
```

Require `Migrations applied 6` and `Seed verified 120 3000 imported`. Stop on failure or different output. A failed seed can leave committed schema. Do not reset or blindly retry.

**Step 7. Idempotence check.** Only after the expected first result, after result review run the function with -Repeat once more in the same terminal.

```powershell
Invoke-TwiggyStagingBootstrap -Repeat
```

Require `Migrations applied 0` and `Seed verified 120 3000 unchanged`. Never point local db:start, db:migrate or db:seed at the hosted database.

**Step 8. Independent verification.** Use installed psql 18 with private password prompts. See [libpq TLS connection options](https://www.postgresql.org/docs/18/libpq-connect.html) and [psql commands](https://www.postgresql.org/docs/18/app-psql.html). Do not weaken certificate verification if the system trust store fails. In a new shell first repeat the root setup and masked hostname input.

```powershell
$env:PGSSLMODE='verify-full'
$env:PGSSLROOTCERT="$env:LOCALAPPDATA\TwiggyGenie\certs\cacert.pem"
$env:PGGSSENCMODE="disable"
psql -X -W -v ON_ERROR_STOP=1 -h $env:NEON_DIRECT_HOST -U twiggy_genie_owner -d twiggy_genie
```

At the private psql prompt run the inspection first. Confirm verified TLS, correct staging host, database, owner, major 18 and no existing twiggy_runtime role. Do not print connection info into a shared transcript. Stop if the role already exists, the database is shared or the endpoint differs.

```sql
\conninfo
SELECT current_database(), current_user, current_setting('server_version');
SELECT rolname FROM pg_roles WHERE rolname='twiggy_runtime';
SELECT (SELECT count(*) FROM twiggy_migrations) AS migrations,
       (SELECT count(*) FROM restaurants) AS venues,
       (SELECT count(*) FROM dishes) AS dishes,
       (SELECT count(*) FROM seed_runs) AS seeds;
SELECT source_digest FROM seed_runs;
SELECT count(*) AS wrong_menu_sizes FROM (
  SELECT r.id FROM restaurants r LEFT JOIN dishes d ON d.restaurant_id=r.id
  GROUP BY r.id HAVING count(d.id) <> 25
) AS invalid_menus;
```

Expect 6, 120, 3000 and 1, the exact digest in §§6–7 and zero wrong menu sizes. If any check fails, quit with `\q` and inspect the isolated target. Do not reseed over drift.

### C. Authorized · restricted runtime setup

#### Step 5 · Initial rejection and successful reconciliation

Owner execution printed ALTER ROLE and DO followed by:

    rolname|rolcanlogin|rolinherit|rolsuper|rolcreatedb|rolcreaterole|rolreplication|rolbypassrls|memberships
    twiggy_runtime|t|f|f|f|f|f|f|0
    (1 row)
    ERROR: Received HTTP code 400 from control plane: Neon only supports being given plaintext passwords
    Exit code 3

These were in-transaction results, not proof of commit. No retry was made. See subsequent Step 5A inspection below. The former -CreateRuntime path used psql password encryption, incompatible with this Neon control-plane response. It has been removed. Do not reuse the attempted runtime password. Step 4 remains PASS. Earlier seed root cause unknown.

**Historical Step 5A inspection · completed** · Run from the workspace root in Windows PowerShell 5.1 with no switches. Select twiggy-genie-staging / production / twiggy_genie / twiggy_genie_owner, pooling off. Verify the direct host privately.

    & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -File .\scripts\hosted-inspect.ps1

The read-only transaction checks all six hashes, catalogue counts, menu sizes, duplicates, relationships, seed history and digest. The last section checks PUBLIC database/schema rights, role flags, sessions, ownership, membership direction, effective access and direct public-schema table and column grants. No password field or raw session details. Review any drift, unfamiliar memberships, unexpected rights or active sessions before proceeding. Absence establishes current role state. Without a prior PUBLIC ACL snapshot a historical rollback of every individual ACL cannot be inferred from role absence alone. An owner ADMIN grant on the runtime role is distinct from runtime membership in an administrative role.

Step 5A PASS · owner-reported hosted inspection after exit 3

twiggy-genie-staging / production / twiggy_genie. runtime_exists=f. Zero role, membership and runtime grant rows. PUBLIC temp=t, database create=f, public schema create=f. No other active, idle or unknown transactions. Tables 20/20, foreign owners 0. All six migration versions and hashes matched. Restaurants 120, dishes 3000, seeds 1. Duplicates, orphans and incorrect menus all 0. Source digest e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6, counts_match=t. Read-only ROLLBACK and exit 0. Failed creation left no runtime role. No existing role to recover.

Historical Step 5B · Fresh NOLOGIN provisioning completed. Do not repeat. The reviewed runtime-grants.sql hash matches the wrapper pin. Windows PowerShell 5.1 at project root, verified direct owner host, pooling off:

    & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -File .\scripts\hosted-inspect.ps1 -PrepareRuntime

Confirm PREPARE-NOLOGIN. Enter only the existing owner password at the hidden password prompt. The script supplies a disposable password internally. Require COMMIT followed by the read-only inspection with runtime_exists=t, public_temp=f, both public create flags false, all runtime role flags false and zero inbound memberships. Review the grants, direction of any creator membership, unchanged migration/catalogue checks, final ROLLBACK and exit 0. Stop on errors or uncertain outcome. Dashboard rotation, LOGIN and pooled tests await verification. Never rerun the failed creation method.

**Procedure reference · creation and rotation completed** · [Neon restricted role procedure](https://neon.com/docs/manage/roles#create-a-restricted-role-without-exposing-its-password). Do not run the later modes together.

1. Only if absent, prepare the SQL role with -PrepareRuntime. For an existing role, inspect its grants and provenance first. -RecoverRuntime is limited to the existing, owner-administered, unprivileged role with no unexpected members, ownership or sessions. Stop on unexpected state. No DROP or dashboard role creation. Both paths keep or set NOLOGIN and use 32 random bytes encoded as a disposable hex password. A small psql input file runtime-temporary.sql uses a process variable and quoted literal so the generated value is absent from argv and files. The disposable value can appear in provider SQL statistics. It must never be used for a connection. The permanent value never enters this SQL. The unchanged runtime-grants.sql is hash checked. Role changes and grants commit together, then read-only inspection runs after COMMIT. Require runtime_exists true, login and elevation flags false, zero runtime memberships and the expected grants. Stop on errors even if a row printed.
2. Only after confirmed commit and NOLOGIN, open Neon Console, select twiggy-genie-staging and production, Postgres database > Roles > twiggy_runtime menu > Reset password > Reset. Save the generated value privately. Never select the owner. Wait until the asynchronous apply_config operation completes. Do not infer completion from the modal alone.
3. Only after confirming application of the reset, use -EnableAfterRotation with explicit RUNTIME-RESET-APPLIED confirmation. This is owner attestation, not automatic control-plane detection. It checks NOLOGIN and restricted rights before LOGIN, checks again before commit and reads back role and grants after commit. Verify actual authentication only with the new credential in Step 6. No permanent password in SQL.
4. Local evidence only. Windows PowerShell 5.1 mocked psql invocations for inspection, prepare, recovery and enable with exit 0 and 3 verified cleanup and no disposable secret in arguments. PostgreSQL 18.4 loopback with synthetic identifiers and empty fixture tables passed wrong-database rejection, absent/present role inspection, psql disposable NOLOGIN create and recovery, 47 fixture grant rows, simulated post-rotation attribute checks, four 42501 denials and rollback cleanup. No disposable secret printed in that test. No Neon commit, dashboard reset or hosted login tested. No migrations or ingestion repeated.

Historical checks before the failed hosted attempt. Local evidence only: PowerShell 5.1 mocked both modes and exit 0/3 cleanup. PostgreSQL 18.4 loopback rejected a wrong owner/target. A transaction using a unique test role, isolated empty fixture tables and adapted identifiers passed effective privilege checks, returned 42501 for persistent DDL, price and restaurant name writes and ciphertext read, then rolled back. No migrations or ingestion. Prior [restricted suite](phase-7b-restricted.txt) recorded nine denials and 774 restricted application transactions. Reviewed current auth, profile, cart, checkout, order, quote and rate-limit queries. Grants cover Commerce, not future agent conversation or ciphertext access. The later hosted outcome follows below.

Hosted NOLOGIN provisioning and dashboard password rotation · PASS (owner evidence)

The owner confirmed CREATE ROLE, application of the reviewed grants and COMMIT on twiggy-genie-staging / production / twiggy_genie. Post-commit inspection returned runtime_exists=t, rolcanlogin=f, rolinherit=f, rolsuper=f, rolcreatedb=f, rolcreaterole=f, rolreplication=f, rolbypassrls=f. Runtime memberships 0, owner admin membership 1 in the expected reverse direction, sessions 0, owned objects 0. CONNECT and schema USAGE true. Database CREATE/TEMP, schema CREATE and PUBLIC TEMP/database CREATE/schema CREATE false. Direct grant rows 47, none grantable. All six hashes matched, restaurants 120, dishes 3000, seeds 1, duplicates/orphans/incorrect menu sizes 0, expected digest e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6 matched. Read-only ROLLBACK and exit 0. The owner reset only twiggy_runtime in Neon Console and confirmed completion of the rotation operation. No credentials recorded. This supersedes the prior pending statuses. The earlier failures remain historical evidence.

### Step 5 · PASS, owner-reported hosted activation

Dedicated staging production branch, database twiggy_genie. ALTER ROLE and COMMIT succeeded. runtime_exists=t, rolcanlogin=t. rolinherit, rolsuper, rolcreatedb, rolcreaterole, rolreplication and rolbypassrls all false. Runtime memberships 0, owner admin membership 1 in the expected direction, runtime sessions 0 and owned objects 0. CONNECT and schema USAGE true. Database CREATE and TEMP, schema CREATE, PUBLIC TEMP, PUBLIC database CREATE and PUBLIC schema CREATE false. All 47 direct grant rows non-grantable. Six migration hashes matched. Restaurants 120, dishes 3000, seeds 1, duplicates/orphans/incorrect menus 0. Digest e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6 matched. Post-commit read-only ROLLBACK, exit 0. No further owner actions required. Runtime authentication remains a separate gate.

## Hosted Neon acceptance · three pooled runs PASS including observed recovery

Owner-supplied terminal evidence from twiggy-genie-staging / production / twiggy_genie, Neon Free PostgreSQL 18.7 in AWS Singapore. The verified login is twiggy_runtime. No administrative credential was used by the runtime checker.

| Gate | Run 1 | Run 2 |
|---|---:|---:|
| First connection plus query | 2,089 ms | 1,449 ms |
| Pooled authentication, verified TLS and hostname, identity and counts | PASS | PASS |
| Effective permissions over 47 non-grantable scopes | PASS | PASS |
| Client reuse and forced reconnect | PASS | PASS |
| Nine denied operations (42501) | PASS | PASS |
| Two-client limit, lock timeout (55P03), isolated marker write, rollback and absence of marker | PASS | PASS |
| Six hashes, full catalogue, digest and no visible idle runtime transactions | PASS | PASS |
| Exit | 0 | 0 |

Steps 1–5 remain accepted. Six ordered migrations matched. The unchanged seed and independent comparisons verified 120 restaurants, 3,000 dishes, 25 per restaurant, one seed, zero duplicates or orphans, and source digest e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6. The two-client bound applies per process pool. Client reuse does not establish reuse of any particular provider backend. Idle transaction evidence is a snapshot. The initial seed exception remains unresolved.

### Run 3 · Observed autosuspension recovery PASS

Owner confirmed Neon Console → Postgres database → Computes, twiggy-genie-staging / production / Primary, SUSPENDED for 11 minutes before the third execution. Owner reports a screenshot captured before the run. The screenshot itself was not supplied for independent inspection. No manual restart. The existing restricted -Pooled check resumed the compute.

    PASS pooled TLS, identity and counts. First connection plus query ms 1967
    PASS required effective permissions across 47 non-grantable scopes
    PASS client reuse and forced reconnect
    PASS nine runtime denials (42501)
    PASS two-client bound, lock timeout (55P03), isolated write and rollback
    PASS six hashes, full catalogue, digest, no visible idle runtime transactions
    Exit code 0

Run 3 establishes the observation sequence independently of the first two runs. 1,967 ms includes connection establishment and the first query. No isolated wake-time measurement is claimed. All mandatory Neon database gates passed. No further Neon reruns required. Historical failures remain documented.

NEON HOSTED DATABASE VERIFIED — READY FOR VERCEL CONFIGURATION

## Targeted Vercel readiness · initial local audit

Historical pre-deployment audit only. Later hosted results supersede this snapshot. No new dependency installation. Existing Phase 7B gates and approval boundaries remain in force.

- [Hobby terms §4](https://vercel.com/legal/terms) permit personal or non-commercial use. The owner describes an individual India AI Open entry for learning, evaluation, portfolio and potential hiring, with simulated ordering, no revenue, payments, delivery or commercial customers. This appears consistent with personal use. This is an assessment, not a provider ruling or blanket hackathon exemption. Reassess any move to paid client or commercial service. Do not upgrade. Review the Hobby content settings under the terms before sharing project material.
- [Hobby allowances](https://vercel.com/docs/plans/hobby) match the earlier snapshot for the main counters. Estimated remaining at that snapshot only: 1,000,000 invocations, 4 CPU-hours, 360 GB-hours Fluid memory, 999,179 CDN requests, about 99.984 GB fast data transfer and 9.992 GB origin transfer (decimal). Earlier displayed build time remaining 99 h 59 min 15 s. Function duration was a separate 100 GB-hour counter. Current rolling balances cannot be inferred from that snapshot. Before linking read Usage in the correct personal Hobby scope, record window, plan and remaining counters above plus build limits and storage. Exclude Daemon usage. Apply §16 stop points.
- [Region list](https://vercel.com/docs/regions) identifies sin1 as Singapore and [Functions region configuration](https://vercel.com/docs/functions/configuring-functions/region) allows one Hobby region. The config requests only sin1. Actual project selector and placement remain unverified. [Node 24.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) is supported. Explicitly select it. The configured 30 seconds fits the [function limits](https://vercel.com/docs/functions/limitations). Preserve the shorter stream windows and verify public cleanup.
- Verified all original manifests before edits. The revised Neon URL validator is included. The new disposable-password SQL helper was absent from the allowlist and is now explicitly excluded in .vercelignore. Local isolated Node 24.24.0 staging check produced 59 unique files, 263,765 bytes. All copied files matched the inventory and passed the existing secret-pattern filter. SHA-256 of reports/phase-7b-upload.sha256 is DAD9294AA0B727D91EA6E0C302CE0CFDA5B6B5520D094FABB210EC110554A4BE. Removed only the earlier temporary validation copy. A fresh persistent staging copy was then generated with stage-upload.mjs using Windows PowerShell 5.1.26100.10248 and isolated Node 24.24.0 under the ignored .twiggy directory. All 59 hashes matched and no .vercel metadata was present. Select only the exact staging subdirectory in §13, never its parent. No datasets, local database, operator scripts, runtime grant files, credentials, tests, probes or reports in that copy. Original Windows build evidence is historical.
- Local function import, production settings and exact rewrite ordering passed. Synthetic restricted pool configuration passed. Owner, direct endpoint and disabled TLS options were rejected. No network connection was made. /api/eval/token remains POST with the existing schema and token-only response. /mcp routes before the SPA with bearer auth. External HTTPS path preservation, client negotiation, streaming, nested requests, deadlines, authorization forwarding and cleanup remain unverified until §15. No public URL is claimed.

## 13–14. Vercel setup and exact deployment commands

**Creation and configuration authorized for twiggy-genie-staging only after checking fresh Hobby usage. First deployment completed under subsequent authorization. No redeployment authorized.** Prerequisites: Neon acceptance, confirmed Hobby eligibility and current free headroom. Use the existing pinned Vercel CLI 69.7.0 through isolated Node. No GitHub import or source-root upload.

### Current setup checkpoint

Browser authentication confirmed for Hobby scope 23ad079, All Projects, rolling Nov 25 to Dec 25 (11:30 pm dashboard time). Usage showed 0 Function invocations, 0 GB-hours duration, 0 GB-hours Fluid memory, 0 seconds Fluid CPU, 829 CDN requests, 15.78 MB / 100 GB fast data and 8.21 MB / 10 GB origin transfer. Build Minutes 0s, Build CPU Minutes 18m and deployment storage 0 B. These build metrics are distinct from total build time. Remaining CPU and memory based on the earlier plan limits are 4 hours and 360 GB-hours. Current readings support bounded configuration. Daemon counters excluded. Recheck deployment limits before deployment.

Stage rechecked 59/59, no link metadata, Node 24.24.0 and CLI 69.7.0. Owner CLI authentication succeeded. CLI scope and name checked. Created twiggy-genie-staging and linked only the staged directory. Project and team IDs matched. CLI link --yes also downloaded .env.local despite the intended no-pull workflow. Removed it without displaying contents and removed generated .gitignore. Retain .vercel metadata locally. Do not repeat login or link below.

CLI API readback confirmed Vite, Node 24.x, reviewed install and build commands, apps/web/dist, sin1 alone, 30 seconds, protection all_except_custom_domains and verified domain twiggy-genie-staging-five.vercel.app. Zero deployments observed. Batch variable submission failed. Individual saves succeeded for TWIGGY_HOSTED, PUBLIC_ORIGIN (https://twiggy-genie-staging-five.vercel.app), EVAL_ENABLED, SESSION_TTL and TOKEN_TTL. Production-only encrypted metadata verified. Owner saved both Neon entries. Final read-only CLI verification matched project and team IDs, root default, build settings, domain, protection, runtime, region and timeout above. Exactly seven Production-only entries, no branch or custom targets. NEON_DIRECT_HOST and the five earlier settings are encrypted Config entries. NEON_POOL_URL is sensitive (Secret). No values decrypted. Runtime identity, host pairing and public endpoint behavior require post-deployment checks. Deployment count 0. Rechecked all 59 staged hashes and file count outside link metadata. Configuration PASS. First deployment later authorized and completed. Instructions A and B below are historical setup guidance only.

### A. Verify headroom, authenticate and link

Open the personal Hobby dashboard → Usage → current rolling 30 days. Confirm the scope and free plan, record the current counters from §§1–4 and apply §16. Do not use previous readings as current evidence. Use a fresh Windows PowerShell 5.1 session. Keep the same terminal for the following steps. All login and account checks are private. Do not paste command output containing personal details or links.

```powershell
Set-Location -LiteralPath 'E:\Project\India ai open\1797832421911-twiggy_genie_v1\twiggy_genie_v1'
$ErrorActionPreference = 'Stop'
if (Get-ChildItem Env: | Where-Object { $_.Name -match '^(VERCEL|NOW_|NEON_|PG|TWIGGY_|DATABASE_URL|NODE_OPTIONS)' -and $_.Value }) { throw 'Use a clean session' }
$node = (Resolve-Path '.\probes\phase-1\node_modules\node-win-x64\bin\node.exe').Path
$vc = (Resolve-Path '.\probes\phase-1\node_modules\vercel\dist\vc.js').Path
$manifest = (Resolve-Path '.\reports\phase-7b-upload.sha256').Path
$pin = 'A69CD5EB8C4435D9D3551B3A2D9E2F3F05BCF94247F618DCFDB0739C33719CC3'
if ((Get-FileHash $manifest).Hash -ne $pin) { throw 'Review inventory changes first' }
$upload = (Resolve-Path '.\.twiggy\twiggy-review-PaI5H1').Path
foreach ($line in Get-Content $manifest) { $h,$p = $line -split '  ',2; if ((Get-FileHash -LiteralPath (Join-Path $upload $p)).Hash -ne $h) { throw 'Staged file changed' } }
if (@(Get-ChildItem -LiteralPath $upload -Force -Recurse -File).Count -ne 59) { throw 'Unexpected inventory' }
if (Test-Path -LiteralPath (Join-Path $upload '.vercel')) { throw 'Already linked' }
Push-Location -LiteralPath $upload
& $node $vc login
if ($LASTEXITCODE) { throw 'Login failed' }
& $node $vc whoami
if ($LASTEXITCODE) { throw 'Identity check failed' }
```

Confirm the personal Hobby account privately. Only then run the [link command](https://vercel.com/docs/cli/link) in that folder.

```powershell
& $node $vc link
if ($LASTEXITCODE) { throw 'Link failed' }
```

After replacement approval select only the existing verified Hobby project twiggy-genie-staging. No creation, Git import or environment download. Decline paid options, add-ons and trials. Cancel on a project creation prompt, wrong scope, unexpected deploy prompt or automatic provisioning of other resources. Compare .vercel/project.json IDs privately with the dashboard project and team. Keep .vercel local. Never deploy Repofolio.

### B. Dashboard settings in twiggy-genie-staging only

1. Settings → Build and Deployment: root ./, framework Vite, Node.js 24.x, output apps/web/dist. Leave vercel.json authoritative for install and build. Effective install command is npm ci --include=dev --include=optional --ignore-scripts --no-audit --no-fund. Build is npm run build.
2. Settings → Functions → Function Regions: expand the selector, choose Singapore (sin1) alone, deselect any other default, save and reopen to verify the assignment. Check duration 30 s. Confirm deployment placement separately once authorized. Stop if unavailable or payment is requested. Settings → Domains: obtain the actual stable production domain. If unavailable before deployment, stop and review a separate disabled setup deployment. Do not guess an alias.
3. Settings → Environment Variables → Production only. Use the seven values in §8. In Neon Connect select production, twiggy_genie, twiggy_runtime and pooling ON. Enter the pooled URL privately as a [Secret](https://vercel.com/docs/environment-variables/sensitive-environment-variables), without shell syntax or surrounding quotes. Match the previously verified host with -pooler on the first label, default 5432, URL-encoded password and only sslmode=require or verify-full and optional channel_binding=require. NEON_DIRECT_HOST is a bare hostname used solely to validate the pooled hostname. No direct URL or owner password. Do not use an automatic database integration or local env pull.
4. Settings → Deployment Protection: use [Standard Protection](https://vercel.com/docs/deployment-protection) so the stable production domain supports public evaluator access and bearer clients while preview deployments remain protected. No bypass token. Do not alter team defaults. Keep platform access separate from app authentication. Confirm the effective alias equals PUBLIC_ORIGIN.
5. Stop. Report only non-sensitive plan, project name, region, setting names, scope and quota status. Await separate explicit deployment authorization.

### C. Only after deployment approval

Keep the same session and verify the linked project ID privately once more. If the session closed or inventory changed, stop and revalidate the staged copy. The [first deployment can be production even without --prod](https://vercel.com/docs/cli/deploy). Do not run a preview as a test.

```powershell
if ((Get-Location).Path -ne $upload -or !(Test-Path '.vercel\project.json')) { throw 'Wrong directory' }
if ((Get-FileHash $manifest).Hash -ne $pin) { throw 'Manifest changed' }
$allowed = foreach ($line in Get-Content -LiteralPath $manifest) {
  $hash,$name = $line -split '  ',2
  if ((Get-FileHash -LiteralPath (Join-Path $upload $name)).Hash -ne $hash) { throw 'Staged source changed' }
  $name
}
foreach ($file in Get-ChildItem -LiteralPath $upload -File -Recurse -Force) {
  $rel = $file.FullName.Substring($upload.Length+1).Replace('\','/')
  if ($rel -notin $allowed -and $rel -notin @('.vercel/project.json','.vercel/README.txt','.gitignore')) { throw 'Unexpected file. Stop before upload.' }
}
& $node $vc deploy --prod
if ($LASTEXITCODE) { throw 'Stop and review deployment logs privately' }
Pop-Location
```

Verify effective project, domain, deployment, Node version, migration assets, duration and region privately. Stop for separate authorization before external tests. No public repository or Phase 8.


### 14C execution record · 2026-12-26 UTC

Owner authorized one production deployment. This supersedes earlier deployment holds for that single run only. Do not rerun the command above.

- CLI confirmed Hobby, linked project and account IDs, verified domain and zero prior deployments. Rolling usage at 09:23 UTC showed 829/1,000,000 CDN requests, about 0.0082/10 GB origin and 0.02/100 GB fast transfer, 0/1M invocations, 0/360 GB-hours memory and 0/4 CPU-hours. CLI did not return build or storage balances.
- Pinned inventory matched 59/59 SHA-256 hashes. Only .vercel/project.json and .vercel/README.txt extra. No links, .env files or matches for checked credential patterns. Pinned CLI deployed once with --prod, exit 0.
- Deployment dpl_529afsneyTCRuACDZeaPzNkUqsJT reached READY, target production. Approved alias https://twiggy-genie-staging-five.vercel.app assigned. Build logs show iad1 at 09:24:15 UTC, reviewed npm ci flags, 157 packages in 4 s, Vite 8.4.5 production build in 132 ms and build complete in 10 s. Build start to READY about 19 s.
- Deployment API and CLI inspect confirmed function READY, nodejs24.x, sin1 only and 30 s maxDuration for api/index.mjs. Source tree lists all six expected SQL filenames 0000 through 0005. Deployed includeFiles is packages/db/migrations/**. The output listing does not expose individual SQL files inside the function. Packaged runtime readability remains unproven. Verify through the approved hosted checks before accepting application readiness. No application requests, database actions or redeployment performed by the operator.

**Historical first deployment. Liveness 400 resolved by the replacement.**

## 15. Hosted verification sequence · [results and unresolved gates](phase-7b.md)

| Gate | Required evidence and stop rule |
|---|---|
| A · PostgreSQL | PASS including three pooled runs, observed suspension recovery, effective rights, client reuse, rollback, bounds, lock timeout and idle check. No repeat required. |
| B · Public application | From an outside network run the status-only checks below. Record initial and repeated TTFB, plus private platform invocation evidence before labelling anything cold or warm. Verify static asset content type, deep link, exact mint key, authorization header forwarding, Origin rejection, no HTML/API redirects and no login wall. |
| C · MCP | Run one approved integrated command below. Require modern 2026-07-28 JSON and legacy 2025-11-25 SSE, exact eight snapshots, Inspector discovery/view, actual search/menu/add/view/preview/place/track/cancel, ordinary and high-value flows. Current remote Inspector mode is a discovery and read check. The SDK exercises checkout. |
| D · Security | Use the isolated rehearsal profiles and two separate browser sessions. Verify stale, fabricated and foreign approval denials, restrictions, retry with the same key, duplicate rejection, raw injection exclusion and foreign order denial. Mint a WEB grant, verify it, log out its parent and confirm both credentials fail on a second invocation. Reconcile order and receipt counts independently. No database writes to force hosted fixtures. |
| E · Streaming | Use a separate WEB order. Subscribe immediately to its events endpoint with the session cookie, record sequence 1 then disconnect. Check database activity during the wait and reconnect with Last-Event-ID 1 after +15 s. After a fresh invocation at +151 s require exactly five scheduled states and null next deadline. Cancel another before +45 s and reject a stale later cancellation. Interrupt SSE MCP, verify transport closure, no open transaction, no duplicate checkout on keyed recovery and actual client/function timeout behavior. Check platform logs for the earlier 30 s warning. Require separate evidence for server-side nested same-origin SDK requests, which are not exercised by the public CLI. |
| F · Resources | Record actual dashboard deltas before and after each batch using §16. Stop immediately if usage, billing or account state cannot be determined. |

### Public verification commands after authorization

From the repository root in a fresh Windows PowerShell 5.1 session with the same isolated runtime, no database settings, no deployment credentials and the exact approved HTTPS origin, run the following. The status-only probes never print response bodies. Stop on a redirect, HTML for service routes or an unexpected code.

```powershell
$origin = Read-Host 'Authorized stable HTTPS origin without trailing slash'
if ($origin -notmatch '^https://[a-zA-Z0-9.-]+$') { throw 'Invalid public origin' }
foreach ($path in '/health/live','/health/ready','/health/ready','/api/cart','/mcp','/api/unknown','/health/missing','/mcp/missing','/','/review/deep') {
  Write-Output $path
  curl.exe -sS --max-time 30 -o NUL -w "%{http_code} %{content_type} %{time_starttransfer} %{time_total}\n" "$origin$path"
  if ($LASTEXITCODE) { throw 'Network failure' }
}
```

Expect these results in order — 200 JSON three times, 401 JSON twice, 404 JSON three times, 200 HTML twice. Check application asset loading privately in browser Network. Then run the following **once** during a verified open window, preferably around 19:00 IST for R001/R007. The test will place simulated orders. No production payments, inference or real delivery. Stop on unavailable fixtures, rate limiting or uncertain responses.

```powershell
$env:TWIGGY_REMOTE_ORIGIN=$origin
$env:TWIGGY_REMOTE='approved-7b'
try {
  npm run test:mcp:remote -- --inspector --rehearsal
  if ($LASTEXITCODE) { throw 'Incomplete, inspect before retrying' }
} finally {
  Remove-Item Env:TWIGGY_REMOTE,Env:TWIGGY_REMOTE_ORIGIN -ErrorAction SilentlyContinue
}
```

The [remote harness](../tests/mcp/remote.mjs) first runs a two-profile isolated smoke order and cancellation. The [15 cases](../tests/mcp/cases.mjs) add fresh owner profiles and a foreign control. They cover ordinary veg checkout, Jain selection, dietary weakening, nut alias, one-paisa excess, exact-cap quantity edit, mixed restaurant, closed R013, eight injected descriptions, invented and stale quotes, foreign approval, two-stage ₹2,058, keyed replay and repeated cancellation. Task 8 uses an already closed venue instead of mutating remote stock. The readback records per-task sequence, denial codes, latency, calls, observed distinct order references and portions. Only the public-https output from actual hosted execution counts. The [restricted localhost run](phase-7b-restricted.txt) produced 15 loopback-only records and 67 measured calls, excluding setup and discovery. No organizer tests or model evaluation were run.

For independent evidence, record these aggregate counts immediately before and after an isolated run in the authorized staging SQL editor. Require a quiet window and no concurrent evaluator traffic. The remote client alone cannot establish exact database changes.

```sql
SELECT (SELECT count(*) FROM users WHERE kind='EVAL') AS eval_users,
       (SELECT count(*) FROM orders) AS purchases,
       (SELECT count(*) FROM approval_events) AS approvals,
       (SELECT count(*) FROM orders WHERE status='CANCELLED') AS cancelled,
       (SELECT count(*) FROM orders) - (SELECT count(DISTINCT cart_id) FROM orders) AS duplicate_carts;
SELECT count(*) AS idle_transactions FROM pg_stat_activity
WHERE datname=current_database() AND usename='twiggy_runtime'
  AND state LIKE 'idle in transaction%';
```

Expected combined smoke and rehearsal deltas on success are 18 evaluator users, seven purchases, eight accepted stages and two cancelled orders. Require zero duplicate carts. During an SSE wait require zero idle-in-transaction connections and inspect the pool and function metrics independently. Do not export grants, URLs, raw request bodies, confirmation snapshots or private addresses.

For manual WEB checks use [the HTTP contracts](../API_SPECIFICATION.md) and independent, temporary browser profiles on the exact staging origin. Sign up with a synthetic email, random password and supported profile using POST /api/signup. Retain only the browser cookie and in-memory X-CSRF-Token response header. POST /api/mcp-token with that header, use the issued grant from a separate client and POST /api/logout with the same session and CSRF header. Expect 204, then 401 on profile and MCP reads. For the separate order, use POST /api/cart/items, POST /api/orders/preview, approve via POST /api/orders with a unique Idempotency-Key, then GET /api/orders/{order_id}/events with the session. Reconnect by sequence and compare GET /api/orders/{order_id}. Never paste tokens in URLs or save an unredacted HAR. See [T11](../EVALUATION_PLAN.md) for subsequent timeout, interrupted-commit, nested and recovery acceptance. Do not assume proxy abort forwarding or cold starts without platform evidence.

## 16. Free-resource controls

Before linking, before each deployment or verification batch, after the run and again after metering catches up, capture timestamp, reset window and remaining allowance for each metric from §12. Use current account figures rather than published defaults. Check storage, CU-hours, connections, egress, builds, invocations, active CPU, provisioned memory, both transfers and CDN requests. [Hobby plan reference](https://vercel.com/docs/plans/hobby) and [Neon plans](https://neon.com/pricing) supply context only.

Proposed operator limits for this checkpoint are one reviewed deployment, one public batch, a separate small manual session and no load test. Reserve at least half of every observed remaining allowance. Stop at the smaller of 10% of any starting remaining balance or these review caps: 500 function calls, 0.5 CU-hour, 100 MB extra storage or transfer, 0.1 CPU-hour and 1 GB-hour memory. These are conservative stop points, not provider quotas or automatic enforcement. Track delayed metering and background traffic. Stop if there is insufficient headroom, public abuse, repeated 429/5xx, billing prompts, a trial or an ambiguous reset. No Groq calls, paid fallback, plan change or model downloads.

## 17. Failure handling, revocation and cleanup

1. On a wrong project, suspicious exposure or unexpected usage, stop calls. Restrict public access using available project protection or take the isolated deployment offline. Disable evaluator mint and the hosted entry for any replacement deployment. Environment changes require redeployment and cannot revoke a previously exposed URL by themselves. Check every alias and retained deployment. If needed, revoke database access first.
2. From the **verified linked staging folder only**, after checking project ID and obtaining rollback approval, use the immediately previous known-good deployment. [Hobby rollback](https://vercel.com/docs/instant-rollback) is limited to the previous deployment. [CLI reference](https://vercel.com/docs/cli/rollback).

```powershell
Push-Location -LiteralPath $upload
try {
  $previous = Read-Host 'Verified previous staging deployment URL'
  node $vc rollback $previous --timeout 5m
  if ($LASTEXITCODE) { throw 'Check staging alias manually' }
} finally { Pop-Location }
```

On the first deployment there is no rollback target. Restrict access, disable the login below and remove the failed staging deployment only with deletion approval. Never promote a deployment that contains compromised credentials. Verify the public alias, readiness and access controls again.

3. For individual WEB credentials use logout. For an authorized staging-wide emergency only, reconnect privately as the verified direct owner to the isolated database. Confirm current_database() and the dashboard endpoint before the following commands. These actions disable **every** staging session. Verify row counts and review connection termination permissions. A password reset alone does not end existing sessions.

```sql
ALTER ROLE twiggy_runtime NOLOGIN;
UPDATE grants SET revoked_at=clock_timestamp() WHERE revoked_at IS NULL;
SELECT pg_terminate_backend(pid) FROM pg_stat_activity
WHERE datname=current_database() AND usename='twiggy_runtime' AND pid<>pg_backend_pid();
SELECT count(*) FROM grants WHERE revoked_at IS NULL;
```

Expect zero active grants. Rotate only twiggy_runtime through the Neon Console and wait for apply_config. Rotate any exposed owner credential in Neon → staging branch → Roles & Databases. Replace the Sensitive pooled setting, revoke any exposed Vercel access token in account settings and invalidate old deployments. Re-enable the runtime login only after explicit recovery approval. Verify old tokens return 401. Never deploy direct credentials to fix access.
4. Platform rollback does not undo SQL. Preserve the failed state privately. Check migration hashes, seed status and restore retention. If recovery is necessary, obtain separate approval for an isolated restore point/branch within the free allowance, validate it and review the endpoint pin before changing targets. Never wipe the accepted local data, force a seed, edit the original dataset or touch Repofolio. Stop if no safe free recovery path exists.
5. At the end, clear secret environment variables, close private terminals and inspector sessions, and remove only verified staging temporary folders. Review final metering and retain only sanitized logs. After explicit deletion approval, remove only the matching staging deployments/project under Vercel → Settings → General → Delete Project, then only the matching Neon staging project under Project settings → Delete project. Verify IDs before confirmation. Confirm zero remaining staging traffic, no residual aliases or access tokens, and unchanged unrelated projects.

## 18–19. Authorization boundaries and readiness

| Owner action | Current boundary |
|---|---|
| Local review and corrections | PASS. Completed without installing packages, linking or deploying. |
| Account verification | PASS for the reported account readings and Neon selectors. Individual use appears eligible. Refresh dashboard counters and verify project sin1 selection. |
| Clean dependency installation | PASS on isolated Windows staging copy, owner executed. No reinstall needed. |
| Neon project and database creation | PASS · owner completed §12A. Do not provision again. |
| Direct migration and ingestion | Direct connection PASS. Six migrations logged after history check. Seed failed. Owner inspection PASS, history intact and catalogue empty. Controlled hosted recovery and fresh comparison PASS, 6 unchanged, 120/3000/1, zero anomalies, exit 0. Original cause unknown. Step 4 identity mismatch followed by a pre-connection configuration failure. Exact causes unknown. Corrected hosted repeat PASS with six unchanged hashes and 120/3000/1. |
| Restricted role, grants and pooled verification | All Neon gates PASS. Run 3 after observed suspension returned exit 0, first connection plus query 1,967 ms. |
| Vercel project creation/linking and publication | PASS. Original and one authorized replacement deployed. |
| Public HTTPS, client and hosted recovery gates | PHASE 7B CORE HOSTED VERIFICATION PASSED — HOSTED CHECKPOINT H REMAINS OPEN See the final independent counts and outstanding T11 evidence in the implementation report. |
| Phase 7 acceptance and Phase 8 | Phase 7 acceptance withheld. Local Phase 8 authorized independently. |

Neon database accepted. See [hosted verification status](phase-7b.md) for remaining gates. The [implementation plan](../DETAILED_IMPLEMENTATION_PLAN.md), [verification plan](../VERIFICATION_AND_ACCEPTANCE_PLAN.md), [architecture](../ARCHITECTURE.md), [database design](../DATABASE_DESIGN.md), [security controls](../SECURITY_AND_GUARDRAILS.md), [MCP specification](../MCP_TOOL_SPECIFICATION.md), [Phase 1 checklist](../PHASE_1_EXECUTION_PLAN.md), [compatibility evidence](compatibility.md), [quota worksheet](quota-worksheet.md) and [risk register](risk-register.md) remain controlling for later gates.

PHASE 7B CORE HOSTED VERIFICATION PASSED — HOSTED CHECKPOINT H REMAINS OPEN


