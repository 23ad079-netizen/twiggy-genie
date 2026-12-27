# Phase 7B · Neon database checkpoint

Sections 12B and 12C are authorized. Only the owner will enter credentials. The existing Free project twiggy-genie-staging, database twiggy_genie, PostgreSQL 18 in AWS Singapore is the sole target. The project and empty database were owner-reported. The owner verified the production branch and direct identity.

## Step 1 · PASS locally

The supplied brief names Neon and requires catalogue seeding. The [dataset README](../README.md) specifies this use. The [public rules](https://acciojob.com/aiopen/rules) require a live submission. No prohibition on private catalogue hosting for the project was identified in these sources. This is a scope assessment, not separate organizer permission. Do not distribute raw files or import intents. Stop if a contrary rule applies.

[Local evidence and exact validation command](phase-7b-neon-verification.txt) records exit 0. Six migration files and their ordered journal match the approved upload inventory. Drizzle hashes and timestamps match. Both JSON/CSV pairs and intents.json match the original hashes. Local staging validated 120 restaurants and 3,000 dishes with the expected combined digest. No files were changed in the dataset.

## Step 2 · PASS · direct connection

[Neon Console](https://console.neon.tech/) → existing twiggy-genie-staging → production → Connect → twiggy_genie → twiggy_genie_owner → pooling OFF. Compare the project and branch selection and the direct endpoint privately. Use only the host field, never a URL at the hostname prompt. Run from a fresh PowerShell 7 session at the project root. Enter the password privately at the hidden psql prompt. [PostgreSQL TLS verification](https://www.postgresql.org/docs/18/libpq-ssl.html) must remain enabled.

```powershell
$env:NEON_DIRECT_HOST = (Read-Host 'Direct hostname only' -MaskInput).Trim()
if ($env:NEON_DIRECT_HOST -notmatch '^ep-[a-z0-9-]+(\.[a-z0-9-]+)+\.neon\.tech$' -or $env:NEON_DIRECT_HOST -match '-pooler\.') { throw 'Stop. Check the direct hostname.' }
if ($env:PGHOSTADDR -or $env:PGSERVICE -or $env:PGPASSWORD) { throw 'Stop. Use a clean PowerShell session.' }
$sql = @'
SELECT current_database() AS db, current_user AS login,
 current_setting('server_version') AS version,
 pg_get_userbyid(d.datdba)=current_user AS owns_db,
 (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace) AS relations,
 (SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace) AS routines,
 EXISTS(SELECT FROM pg_roles WHERE rolname='twiggy_runtime') AS runtime_exists
FROM pg_database d WHERE datname=current_database();
'@
try {
  $env:PGSSLMODE='verify-full'
  $env:PGSSLROOTCERT="$env:LOCALAPPDATA\TwiggyGenie\certs\cacert.pem"
  $env:PGGSSENCMODE='disable'
  psql -X -W -p 5432 -h $env:NEON_DIRECT_HOST -U twiggy_genie_owner -d twiggy_genie -v ON_ERROR_STOP=1 -P pager=off -c '\conninfo' -c $sql
  "Exit code $LASTEXITCODE"
} finally {
  Remove-Item Env:PGSSLMODE,Env:PGSSLROOTCERT,Env:PGGSSENCMODE -ErrorAction SilentlyContinue
}
```

Step 2 PASS (owner-operated Windows PowerShell 7). twiggy-genie-staging / production / twiggy_genie, PostgreSQL 18.7 (70668ff2). Login twiggy_genie_owner, owns database true, password used true, superuser off. SSL true, OpenSSL TLSv1.3, TLS_AES_256_GCM_SHA384, 256 bits. Public relations 0, routines 0, runtime role absent. Exit 0.

The system trust store failed certificate verification. The successful psql run used PGSSLMODE=verify-full, PGGSSENCMODE=disable and PGSSLROOTCERT=$env:LOCALAPPDATA\TwiggyGenie\certs\cacert.pem from https://curl.se/ca/cacert.pem. The assumed neondb_owner login was incorrect. Authentication succeeded with twiggy_genie_owner. Node uses NODE_EXTRA_CA_CERTS at startup with explicit TLS server name and rejectUnauthorized enabled. No change to loopback configuration, pooled identity or runtime grants.

## Step 3 · PASS after controlled recovery

Owner transcript from the one authorized first run on production:

    Migrations applied 6
    Hosted bootstrap failed at seed Do not retry or reset.
    Exit code 1
    Stop. Do not retry or reset.

The first line follows migration COMMIT and a separate six-version and digest comparison. This is strong evidence of committed migrations at that time. The subsequent inspection below confirmed this state. No further action had occurred at that checkpoint.

The old catch discarded the exception. Seed includes a second source validation, BEGIN, settings, locks, history, 120 restaurants, twelve batches of 250 dishes, seed history, exact readback comparisons, COMMIT and post-commit assertions. Rollback is attempted on transaction errors, with client discard if rollback fails. A lost commit response or later assertion could leave committed data. No SQLSTATE survived the original catch. Possible causes include permission or constraint errors, readback differences in numeric/time/array values, a lock wait (2 s), statement timeout (9 s), idle transaction expiry (10 s), client query timeout (12 s), or connection interruption. None is established.

The new operation markers and allowlisted error summary follow nested causes without printing raw SQL, parameters, messages or server details. No business data, migrations, timeout settings or grants changed.

### Hosted read-only inspection · PASS (owner supplied)

Windows PowerShell 5.1, twiggy-genie-staging / production / twiggy_genie, direct owner twiggy_genie_owner, PostgreSQL 18.7, read-only on, transaction_timeout 0, UTF8, GMT, ISO MDY. Other active, idle-in-transaction, other transactions and unknown states all 0. Twenty expected tables, zero missing, extra or foreign owned. Migration versions 1790000000000 through 1790000000005 all matched their original SHA-256 pins. All four inspected tables owned, selectable and insertable. Invalid constraints 0. Dish-to-restaurant FK present.

Restaurants 0, dishes 0, seeds 0, digest rows 0, duplicate restaurants/dishes/seeds 0, orphans 0, wrong menu sizes 0. ROLLBACK, exit 0. This confirms six committed migrations and no residual catalogue data at inspection. It cannot reconstruct the original exception. The original failure remains unexplained. No timeout, permission or constraint cause established.

### Historical recovery design · completed, do not rerun

The CLI requires a separate authorization flag. It validates TLS and the pinned target, checks the original four catalogue files against baseline hashes, cross-checks CSV, stages the full digest, and compares both local journal and database history with six independent pins. It checks public table and column inventory, ownership, access, RLS, relevant constraint counts and FK, runtime role absence and conflicting sessions. It rechecks after acquiring the migration advisory lock and share-row-exclusive locks on history and all three seed tables. All three counts must be zero. The existing seed logic inserts and compares all rows, then aggregate checks verify unique IDs, relationships, menu sizes, counts and one matching seed record before commit. A fresh TLS connection repeats schema/history checks, aggregates and full readback in a read-only transaction. No migration execution, reset, role creation, automatic retry or Commerce limit change.

Success requires exit 0, fresh read-only PASS, 6 migrations unchanged, 120/3000/1, zero duplicates/orphans/bad menus and digest e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6. On any failure or ambiguous exit, including commit or post-commit errors, stop immediately. A fresh inspection is required before considering further action. The guard is per invocation and rejects a populated catalogue. It cannot consume a durable attempt token on rollback. Do not launch twice.

### Recovery tests · local only

Local PostgreSQL 18.4, temporary TLS listener 127.0.0.1:45439, GMT, disposable cluster with a non-superuser database owner. Test setup alone installed the schema in the empty local fixture. Test certificate creation initially failed under sandbox OpenSSL restrictions. The approved local test outside the sandbox exposed an unclassified failure during partial-state rejection. Replacing the boolean empty check with exact integer counts made the rejection explicit. Regression output is in the verification log. The injected local SQLSTATE 23514 is a test control, not evidence of the hosted root cause. Windows PowerShell 5.1 cancellation and malformed synthetic input both cleared credentials. These local checks preceded hosted execution.

### Local reproduction

PostgreSQL 18.4 failed to bind loopback 55439 twice (permission denied). A temporary 45439 launch ended with its shell. The local server completed startup recovery on the next launch. In one session a disposable test database passed six migrations, wrong-target rejection and the inspection SQL with local identity substitutions. Injecting a local D1501 check produced SQLSTATE 23514 at insert-dishes-7 with zero rows in all three tables after rollback. Removing only that test constraint allowed 120/3000/1, zero duplicates, orphans and bad menus, expected digest and unchanged repeat. Disposable test database removed and local server stopped. No spontaneous failure reproduced. This earlier reproduction was local only.

### Hosted recovery and fresh post-commit check · PASS

Owner-reported actual execution on the dedicated Free project, production branch:

    PASS seed-only recovery and fresh read-only verification
    Migrations unchanged 6 | restaurants 120 | dishes 3000 | seeds 1
    Duplicates 0 | orphans 0 | incorrect menus 0
    Source digest e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6
    Exit code 0
    PowerShell LASTEXITCODE 0

The one recovery attempt is complete. Do not run it again. Original failure cause unknown.

## Step 4 · PASS after corrected retest · historical attempts below

The original repeat-7b wrapper still enters migrate(), including CREATE TABLE IF NOT EXISTS. Use the existing seed unchanged branch in verify-existing mode instead. PostgreSQL enforces read-only transactions. Missing history fails before inserts. The verified catalogue checks are now shared with recovery. Two separate TLS clients compare all six pinned versions and hashes, owner and schema, every staged catalogue field, totals, digest and relationships, ending both snapshots with ROLLBACK. This checks the actual unchanged branch without replaying migration DDL or a write-capable bootstrap.

From the project root use Windows PowerShell 5.1 and the verified direct host and owner URL at the two masked prompts. Close other database clients first. Confirm twiggy-genie-staging / production / twiggy_genie / twiggy_genie_owner, pooling OFF.

    & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -File .\scripts\hosted-repeat.ps1

Require exit 0, six matches, zero migrations, unchanged 120/3000, one seed, zero duplicates, orphans and incorrect menu sizes, and the digest above. Return only sanitized results. Stop on failure.

Local verification only. TypeScript build passed. Windows PowerShell 5.1 synthetic invalid input rejected with cleanup. Node 24.24.0 disposable PostgreSQL 18.4 TLS fixture:
& .\probes\phase-1\node_modules\node-win-x64\bin\node.exe tests/fixtures/catalogue/recovery.mjs repeat-only
PASS wrong login and database
PASS wrong and pooled endpoint
PASS empty rejected, normal fixture import, read-only unchanged and fresh full check, six versions and hashes unchanged
PASS catalogue drift rejected
Exit 0.

### Step 4 first hosted attempt · FAIL, diagnostic retest pending

Owner returned {"phase":"repeat","operation":"identity","reason":"verification mismatch"} with process and PowerShell exit 1. No retry or mutation reported. This does not invalidate Step 3. The specific failed predicate cannot be recovered from the old aggregate result. The original seed failure is also unresolved.

Reviewed hosted-repeat.ps1, hosted-repeat.mjs, hosted-catalogue-checks.mjs, hosted-seed-recovery.mjs, packages/db/neon.mjs and the local recovery fixture. The same shared identity query guarded recovery and its fresh read-only verification. Both fresh recovery verification and repeat use repeatable-read read-only, public then pg_catalog, and the same timeouts. Endpoint format, matching direct host (no pooler), credentials configuration, local source digest and migration file pins, socket encryption and certificate authorization, BEGIN and SET LOCAL all preceded the reported assertion. Matching user-entered endpoints cannot prove the dashboard project or branch. The failing attempt did not reach schema inventory, permissions, constraint checks, hosted hash comparison, seed history or catalogue comparison.

Previously strict equality expected one object with db and login strings and safe Boolean true. Now fixed labels identify each required condition. db = twiggy_genie, login = twiggy_genie_owner, session_matches = current_user equals session_user, database_owner = database owned by current_user, public_schema = current schema public, postgres_18 = major 18, non_superuser = is_superuser off, runtime_absent = twiggy_runtime absent. For other client backends in this database excluding the current PID, other_states_visible requires no null state, other_clients_idle requires no known non-idle state and no_other_transactions requires no transaction start. These three jointly retain the original exclusion. A hidden state or competing session is possible, not established. New read_only explicitly requires on for both repeat snapshots. Recovery write transactions retain their existing behavior. Wrong cardinality or shape and type mismatches now have dedicated labels. Output contains fixed failed predicate names only. No bypass, timeout or privilege changes.

Local evidence only. Isolated Node 24.24.0 ran tests/fixtures/catalogue/identity.mjs, exit 0. Twelve false conditions and twelve type mismatches, missing/extra rows, unexpected shape, combined failure redaction and connection discard passed. PostgreSQL 18.4 loopback read-only tests against postgres on temporary port 45439 reported db, login, non_superuser for the local test login. A second idle-in-transaction client additionally failed other_clients_idle and no_other_transactions. Both cleared after peer rollback. Cluster stopped. Windows PowerShell 5.1 synthetic invalid URL rejected with cleanup. No migrations, ingestion, recovery or role creation run.

Retest once with the Windows PowerShell command above. Do not run the historical fixture command, bootstrap or recovery. Return only the sanitized JSON including failed labels and exit status or the normal PASS summary. Even if the retest passes, it cannot establish the earlier cause. Step 5 remains blocked until Step 4 passes.

### Step 4 second owner attempt · FAIL before connection

{"phase":"configuration","operation":"direct-tls","reason":"unclassified failure"}
Exit 1, PowerShell LASTEXITCODE 1. No hosted retest performed by the assistant. Step 3 remains PASS.

The earlier identity mismatch happened after connection. The second label covered runtime checks, URL parsing and lazy pool construction before checkRepeat entered source validation or called connect. A certificate handshake had not started. The endpoint validator discarded the reason for every parse or policy failure. Synthetic mismatched endpoints reproduced this exact output, which does not identify the actual input or establish the earlier identity cause.

Compared the owner wrappers and Node paths. Both use PowerShell 5.1 SecureString prompts, BSTR clearing, process-only variables, isolated Node 24.24.0, the same Mozilla bundle, hostedPool(env,true), matching direct hostname, forced certificate verification, SNI and channel binding. Recovery has its own write authorization. No change to the prompts, limits or recovery logic. Configuration now labels runtime, environment, CA, TLS policy and endpoint validation separately. Endpoint errors give fixed field guidance, never raw inputs. Connection, socket and transaction initialization have separate stages. Independent repeat follows the recovery read-only check order: inspect, totals, every row, rollback, discard.

Correction to earlier session policy: only in confirmed read-only repeat snapshots, other session state visibility, activity and transactions are advisory. Repeatable read provides a consistent snapshot per connection. Each snapshot must pass all identity, schema, migration, digest and record checks. All types are still checked. Write/recovery exclusion remains strict.

Local only: isolated Node tests/fixtures/catalogue/identity.mjs exit 0 (mandatory predicates, type and shape errors, advisory vs strict modes, redaction, cleanup and 11 invalid input cases). Initial test fixture replaced the username instead of database path, corrected and rerun. Existing isolated direct and pooled config assertions passed. Windows PowerShell 5.1 synthetic masked prompts and real Node returned endpoint-options / URL hostname differs from the verified endpoint, exit 1 as intended, cleanup passed. No remote operations, migrations or seed runs.

Next: use the same hosted-repeat.ps1 command above once, with the bare verified host followed by the complete direct URL from the same selection. No quotes or psql prefix. Return only sanitized summary or diagnostic and exit code. Step 4 pending. No runtime role or pooled verification until PASS.

### Step 4 · PASS on corrected hosted retest

Owner-reported terminal evidence, twiggy-genie-staging / production / twiggy_genie:

    PASS read-only repeat and independent full catalogue verification
    Migration hashes matched 6 | migrations applied 0
    Seed verified 120 3000 unchanged | seeds 1
    Duplicates 0 | orphans 0 | incorrect menus 0
    Source digest e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6
    Exit code 0
    PowerShell LASTEXITCODE 0

This supersedes the historical pending statuses above. Earlier failures remain recorded. Neither the original seed exception nor the earlier repeat failures have a proven cause. No migrations or catalogue ingestion repeated.

## Step 5 · Initial rejection and successful reconciliation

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
