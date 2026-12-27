# Phase 2 — Local storage and ingestion

**PASS for local storage and import.** [Final command log](phase-2-verification.txt) · [Initial database run](db-initial.txt) · [Change inventory](phase-2-files.sha256)

## 1. Phase 1B acceptance

Accepted under the owner's conditional authorization. Before changing the workspace, npm run verify exited 0 with 14 contract and 17 support tests. All 61 handoff hashes matched. Reviewed the eight strict MCP input/output pairs, SDK discovery and snapshot assertions, exact POST /api/eval/token token-only response, hostile fields, test target refusals, bundle graph and prior clean build. No production handlers were present. The original clean npm ci was owner-executed. No second machine was used. See [acceptance evidence](phase-1b-local/acceptance.txt) and [updated report](phase-1b.md).

## 2–3. Implementation and files

The new private packages/db workspace uses pg 8.23.1 and Drizzle ORM 0.45.4 with Zod 4.6.7. Node 24.24.0, npm 11.13.0, Windows x64 and PostgreSQL 18.4 were exercised. The [27-file manifest](phase-2-files.sha256) covers all changes except this report and the manifest itself. It excludes generated outputs, local data and credentials.

Added packages/db, scripts/database.mjs, tests/fixtures/catalogue and evidence files. Updated the root manifest and lock, TypeScript, Vitest and Biome configs, ignore rules, integrity checker, Phase 1B report, roadmap and traceability. [Storage decisions](../packages/db/README.md) preceded implementation. No domain table was omitted. SQL owns constraint definitions and the Drizzle table mappings describe data access.

## 4–6. Entities, migrations and constraints

| Storage | Relationships and behavior |
|---|---|
| users, profiles, grants | One profile per user ID, scoped parent grants, normalized unique email and expiry checks |
| restaurants, dishes, seed_runs | Dish parent FK, raw descriptions, integer paise, immutable source digest identity and unique seed record |
| carts, cart_items, confirmations | One ACTIVE cart per user, same-restaurant lines, one LIVE confirmation per cart, owner/cart-bound prior confirmation |
| orders, order_items, order_status_history | Unique cart and confirmation, composite owner and restaurant references, immutable order identity and line snapshots, append-only unique sequence and status |
| requests, conversations, approval_events, turns, quote_envelopes | Scoped receipts, owner-bound conversations and quotes, unique owner/turn, lease and fence fields, encrypted-envelope storage and nonce uniqueness |
| inference_windows, rate_events | Composite reservation windows, bucket and expiry indexes |

The explicit runner reads [Drizzle journal](../packages/db/migrations/meta/_journal.json) entries, serializes migration transactions with a transaction-scoped advisory lock and verifies SHA-256 history in twiggy_migrations. This technical ledger is additional to the 19 domain tables. No application startup migration.

1. 0000_storage.sql defines tables, PKs, FKs, ranges, enums, canonical distinct allergens, Jain implication, UTC-aware timestamps and monetary arithmetic.
2. 0001_guards.sql adds partial uniqueness, lookup indexes, immutable snapshot protections, revision and update timestamp triggers.
3. 0002_limits.sql validates persisted cart limits including integer paise and voids affected live confirmations on catalogue updates.

The database enforces relational integrity. Future services still own authorization, stale-fence comparisons, valid transition order, aggregate reconciliation, expiry decisions and explicit approval. No production checkout, user authentication or agent was implemented.

## 7–9. Catalogue validation and results

Four catalogue files are byte-checked against the original [baseline](phase-1b-baseline.json) before UTF-8 decoding. Strict typed JSON validation checks IDs, cuisine, coordinates, ratings, hours, diet, Jain flags, arrays, spice, price and preparation time. Canonical CSV encoding checks all fields including booleans, escaped quotes and semicolon arrays. Parents are inserted before batches of 250 dishes in one transaction. Reads compare all mapped values before commit and on replay. All 120 descriptions matched the original, including the eight atypical descriptions. No text was executed. The 40 intent fixtures remain separate and no intents table was created.

| Verified metric | Observed |
|---|---:|
| Restaurants | 120 |
| Dishes / distinct dish IDs | 3,000 / 3,000 |
| Dishes per parent | 25 |
| Incorrect group sizes / orphans | 0 / 0 |
| Spice zero | 430 |
| Seed records after replay | 1 |

Initial development import returned imported, then unchanged. The final two development commands both returned unchanged because the catalogue was already present. A separate fresh test DB returned imported then unchanged after induced rollback. Combined SHA-256 in restaurants JSON, dishes JSON, restaurants CSV, dishes CSV order was `e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6`. Duplicate primary keys failed. Unexpected source bytes or persisted revision drift aborted import without overwriting existing data.

## 10–12. Transactions, pooling and plans

One checked-out client per transaction, rollback on error, discard on rollback failure and release in finally. The lock helper visits profile, cart, restaurant, sorted dishes and confirmation before reading database time. The deterministic clock override requires test mode. A second session received 55P03 while the first held its lock. An uncommitted change remained invisible and rollback preserved 10,000 paise. Two committed concurrent increments produced 10,002.

Pool maximum two, minimum zero, 1.5 s acquisition, 4 s idle, 12 s client query, 9 s server statement, 2 s lock and 10 s idle transaction timeouts. A third acquisition timed out. Releasing the two clients restored access. Forced statement cancellation and termination of the test connection itself were followed by successful queries, zero waiters and all remaining clients idle.

The suite verified 11 named indexes plus printed the full inventory. EXPLAIN observed dish_lookup for restaurant and price ordering, restaurant_lookup with a separate rating sort for Pune and single_cart for active cart lookup. These are plan observations on small local data, not throughput measurements.

## 13–15. Commands, results and failure cases

PASS indicates an observed successful gate. FAIL indicates an observed failed attempt. BLOCKED applies to approval-dependent work. DEFERRED identifies hosted checks. NOT RUN identifies unexecuted work.

| Command from workspace root | Exit | Evidence |
|---|---:|---|
| npm run verify before Phase 2 | 0 | PASS 31 Phase 1B tests |
| npm install --package-lock-only --offline --ignore-scripts --no-audit --no-fund | 1 then 0 | Initial cache miss, final offline metadata refresh passed |
| npm install --package-lock-only --ignore-scripts --no-audit --no-fund | 0 | Approved metadata lookup only |
| npm ci --include=optional --ignore-scripts --no-audit --no-fund | 0 | Owner transcript, 159 packages |
| node scripts/database.mjs start, migrate, seed twice, test, stop (individual invocations) | 0 each on successful runs | Initial two migrations, third upgrade, initial import, replay and 33 initial checks |
| node scripts/database.mjs migrate in detached follow-up shell | 1 | FAIL connection refused before restart fix |
| npm run verify | 0 | Final root run |
| npm run typecheck, npm run lint, npm run format:check, npm run build | 0 each | Chained by verify, 27 lint/format files, four workspace builds and browser scan |
| npm run test:contracts, npm run test:support, npm run test:seed | 0 each | 14 + 17 + 5 = 36 Vitest passes |
| npm run test:integrity -- --installed | 0 | Installed pins, workspace links and hashes |
| npm run db:start, npm run db:migrate | 0 each | Existing cluster started, zero unapplied migrations |
| npm run db:seed twice | 0 both | Identical digest, unchanged |
| npm run test:db | 0 | 34 real database checks including 19-table column and nullability parity |
| npm run db:stop | 0 | Project cluster stopped |

The final counts exclude repeated and earlier runs. Logical pg_dump and single-transaction pg_restore passed in an independently created database. An intentionally broken migration rolled back its marker table and left the prior ledger intact. The next upgrade and subsequent replay passed. A temporary test-only constraint rejected D1501 after earlier batches had been inserted. All three catalogue tables remained empty before recovery. Other negative tests cover bad foreign keys, duplicate tags, invalid Jain flag, wrong diet, negative and overflowing money, invalid limits, second active cart and quote, wrong restaurant, foreign cart, prior quote, approval, receipt and order, invalid status, immutable reference and duplicate history.

### Optional reproduction in PowerShell 7

No installation or manual configuration is needed on the current laptop. Use a new shell without PG or database URL variables. PostgreSQL 18 binaries must be on PATH. A fresh checkout additionally needs the original dataset, baseline and probe evidence, followed by the owner-run npm ci command above. The final metadata refresh declared the existing contracts workspace directly for db. No new external package was required. A second clean npm ci after that metadata change was NOT RUN.

```powershell
Set-Location -LiteralPath 'E:\Project\India ai open\1797832421911-twiggy_genie_v1\twiggy_genie_v1'
$env:Path = "$(Resolve-Path .\node_modules\node-win-x64\bin);$env:Path"
npm run verify
if ($LASTEXITCODE) { throw 'Workspace verification failed' }
npm run db:start
if ($LASTEXITCODE) { throw 'Project cluster unavailable' }
try {
  foreach ($gate in 'db:migrate','db:seed','db:seed','test:db') {
    npm run $gate
    if ($LASTEXITCODE) { throw "Failed $gate" }
  }
} finally {
  npm run db:stop
}
```

Verify builds the shared contracts first. Start initializes or resumes dedicated storage. Migrate applies only pending history. Seed twice demonstrates replay. Test creates fresh isolated databases. Stop shuts down only this project cluster. Expect exit 0 for each, 36 Vitest passes and 34 database checks. A clean DB applies three migrations and imports once.

## 16–18. Security, integrity and corrections

Local SCRAM credentials were generated under ignored .twiggy. Connections restrict host, port, role and database names, reject inherited connection variables and compare actual database, role, port and data directory. Stop checks the project marker, directory and PID file. No unrelated database was dropped, reset or migrated. The generated password was absent from all 27 inventoried files and both client artifacts. No public repository exists. Ignore rules do not protect a manually shared workspace archive. Exclude .twiggy and all secret files.

All six source files, Phase 1 probes, probe lock and prior evidence matched. The final checker reports 73 unchanged baseline hashes plus the separately pinned updated REQUIREMENT_TRACEABILITY.md. The original 80-entry manifest was preserved. Final root lock SHA-256 `623DD897EF148724713CD506071E5584A94A9DCD1115969A834407E83A4E24DE`.

The initial offline registry miss was resolved by metadata-only lookup. The sandbox terminated a background server between shells. The startup check now uses pg_ctl status and the complete sequence runs in one shell. Previously committed data survived. The final suite added SQL/Drizzle mapping verification to the original 33 database checks.

## 19–21. Traceability, checklist and readiness

- [x] Phase 1B accepted. Existing regression suite preserved.
- [x] M1 identity and M3 ownership storage constraints, M2 catalogue and order persistence, M5 turn and quota storage. See [traceability](../REQUIREMENT_TRACEABILITY.md).
- [x] T2 import, hash checks, repeated seed, failure rollback, upgrade and isolated restoration.
- [x] Pool saturation, transaction isolation, recovery, schema and plan evidence. Project cluster stopped.
- [ ] Independent review and explicit Phase 3 approval. Phase 3 is BLOCKED and NOT RUN.

The local role owns the disposable cluster. Separate least-privilege runtime and migration credentials, hosted TLS, Neon pooling and Vercel/public MCP checks remain DEFERRED to the authorized hosted checkpoint. The local configuration deliberately rejects remote targets. Temporary test and restore databases remain inside the stopped cluster and each future test run adds two. No cleanup of unrelated data was attempted. No paid services, hosted inference, provisioning or deployment were used.

READY FOR INDEPENDENT PHASE 2 REVIEW
