# Phase 3 — Authentication, profiles and evaluator issuance

**Phase 2 accepted by the owner.** All local Phase 3 gates passed. [Final regression log](phase-3-verification.txt) · [Baseline](phase-3-baseline.txt) · [Change inventory](phase-3-files.sha256)

## 1–3. Baseline, implementation and files

All 27 Phase 2 inventory digests matched before changes. The baseline ran verify, db:start, db:migrate, db:seed, test:db and db:stop successfully. The owner subsequently ran a clean npm ci with 159 packages and exit 0. The final lock includes the existing DB workspace as a direct server dependency. No new external package, global configuration or service was needed. Root lock SHA-256 `56519F19994A81508CC913F360D517A09361120B0149E5A4E2693C63874EED06`.

The 24-file inventory includes new server app, profiles, credential, grant and rate modules, migration 0003_identity, HTTP tests, independent worker and three evidence logs. Modified the workspace manifests, lock, environment example, shared HTTP contracts, Drizzle schema and journal, DB command runner, schema parity check, integrity pin, roadmap and traceability. This report and inventory are additional. Earlier evidence remains historical.

## 4–6. Identity and grant architecture

Express uses shared strict request objects, a 64 KiB uncompressed JSON limit, no-store responses, server-generated request IDs and structured errors. Signup normalizes email, enforces unique storage, accepts 12–256 character nonblank passwords and creates user, profile and session together. Login uses generic credential failures and performs a dummy derivation for missing users. Successful authentication rotates the presented session and revokes its descendants. Sessions on other devices remain independent.

The pinned [Node crypto implementation](https://nodejs.org/docs/latest-v24.x/api/crypto.html) provides asynchronous Argon2id. Parameters follow the [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) with 19 MiB, two passes, parallelism one, 16 random salt bytes and a 32-byte result. Password verification uses timing-safe comparison. Raw passwords and grant values are never persisted by these routes.

| Purpose | Audience | Scope and expiry |
|---|---|---|
| SESSION | WEB | Up to 12 hours, HttpOnly, SameSite Strict, Path=/ |
| HOST | MCP | External user grant, up to two hours and bounded by WEB parent |
| GENIE | MCP | Internal function only, five minutes maximum and bounded by WEB parent |
| EVAL | MCP | Fresh EVAL account, up to two hours and bounded by account expiry |

Grant secrets contain 32 random bytes. Database lookup uses SHA-256 digests. Authentication checks purpose, audience, owner, expiry, revocation, active account and any parent on each request. The purpose column distinguishes internal provenance from external HOST use. Migration 0003 expects the pre-auth grants table to be empty. It will fail closed if unexpected grants exist. The parity test now runs after all migrations.

Production requires an exact HTTPS PUBLIC_ORIGIN and uses a Secure __Host- cookie. HTTP is limited to loopback development/test. The local runner binds 127.0.0.1:3000. Browser signup and login require matching Origin. Authenticated writes additionally require the session-bound X-CSRF-Token returned on signup, login or profile read. No forwarded source header is trusted. SESSION_TTL and TOKEN_TTL are bounded positive seconds. EVAL_ENABLED accepts true or false.

## 7–10. Profiles, evaluator contract and isolation

GET and PATCH /api/profile derive the owner from the WEB cookie. A profile lock, expected revision check, active-cart locks, revision trigger and quote invalidation share one transaction. Concurrent edits with the same revision produced one 200 and one 409. Address and a paired geographic pin are required at web signup. Supported cities come from the imported catalogue. City changes require paired coordinates. The pin is latitude and longitude. No postal field was added.

Diet values are veg, jain, eggetarian and nonveg. INR converts to integer paise. Known allergen aliases normalize and deduplicate. Unresolved strings survive in profiles and the restriction helper flags them as blocking. Migration 0003 changes only profile tag validation, retaining the stricter dish whitelist. Phase 4 must consume that blocking decision. No catalogue eligibility logic ran.

POST /api/shopping-session/end requires confirmed=true, cart_id and cart_version. Only the owner's matching ACTIVE cart can be abandoned. Its live confirmations are voided without editing the profile.

POST /api/eval/token needs only the four public fields. No login, address, API key or existing session is required. A supplied foreign Origin is rejected. The validated profile is stored with normalized restrictions and exact paise. A known city uses its restaurant centroid. An unsupported city remains UNSERVED with null coordinates. User, profile and MCP credential commit together. An injected PostgreSQL grant failure returned 503 with all three table counts unchanged. Two concurrent identical requests produced different persisted owners and tokens.

## 11. Abuse controls

Persistent rate_events use separate source and subject digests, sorted transaction-level locks, database time and bounded expiry cleanup. Local sliding 60-second limits are 12 signup, 10 login, 30 authenticated token issues and 240 evaluator mints per bucket. These are implementation defaults, not evaluator requirements. The evaluator uses a profile digest as subject. HTTP login attempts reached 429 in a second process. The evaluator test populated quota rows directly and verified HTTP 429 without issuing hundreds of credentials. Hosted proxy identity and shared-network ceilings require checkpoint H review.

## 12. Redacted local HTTP evidence

Observed test exchanges summarized below. Values representing secrets are placeholders. No raw capture was saved.

| Request | Response |
|---|---|
| POST /api/signup with supported profile | 201, user_id and profile, session cookie and CSRF header |
| POST /api/login with incorrect password | 401 INVALID_CREDENTIALS |
| PATCH /api/profile without CSRF | 403 |
| PATCH with stale revision | 409 |
| POST /api/eval/token with {"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500} | 200 {"token":"[redacted]"} with no other keys |
| POST /api/logout with valid session and CSRF | 204, prior WEB and MCP access subsequently rejected |
| GET /health/live and /health/ready | Minimal boolean bodies, readiness 503 before seed and 200 afterward |

The Phase 1 synthetic HTTP handler was mounted behind the new bearer middleware in a test-only adapter. The SDK client called synthetic view_cart and received the expected subject. This bypassed the old synthetic credential parser. No production MCP tool, public endpoint or remote transport certification is claimed.

## 13–18. Verification and corrections

| Commands from project root | Exit | Outcome |
|---|---:|---|
| npm install --package-lock-only --offline --ignore-scripts --no-audit --no-fund | 0 | PASS workspace metadata only |
| npm ci --include=optional --ignore-scripts --no-audit --no-fund | 0 | PASS owner transcript |
| node scripts/database.mjs with start, migrate, auth, token, stop individually | 0 | PASS initial smoke, one new migration, 11 auth and 14 token groups |
| npm run verify first full attempt | 1 | FAIL [format check](phase-3-format-initial.txt) on app.ts |
| npm run format | 0 | One file corrected |
| npm run verify rerun | 0 | PASS complete chain |
| npm run typecheck, npm run lint, npm run format:check, npm run build | 0 each | PASS via verify, all workspaces and bundle scan |
| npm run test:contracts, npm run test:support, npm run test:seed | 0 each | PASS 14 + 17 + 5 Vitest cases |
| npm run test:integrity -- --installed | 0 | PASS installed versions, links and source checks |
| npm run db:start, npm run db:migrate, npm run db:seed | 0 each | PASS replay and unchanged catalogue |
| npm run test:db | 0 | PASS 34 PostgreSQL checks including restore |
| npm run test:auth | 0 | PASS 13 HTTP/security groups |
| npm run test:token | 0 | PASS 14 HTTP/security groups |
| npm run db:stop | 0 | PASS stopped dedicated cluster |

Counts cover the final run only. Negative cases include foreign fields, wrong audience, bad origin, absence of CSRF, missing and malformed bearer, expiry, disabled account, invalid addresses, budgets and locations, invalid parent, concurrent edits and failed issuance. A separate Node process accepted an active grant and rejected it after logout. An independently revoked parent also blocked an otherwise unrevoked child. The application logger emitted only generated request IDs and status. The known local DB password was absent from the inventoried files and browser output. Browser scans found no server markers.

Integrity covered all six original source files, 120 restaurants, 3,000 dishes, 40 intent IDs, previous probe code, probe lock and evidence. 73 baseline hashes matched plus the separately pinned Phase 3 traceability revision. Four newly created test/restore databases were removed on the final run. Cleanup requires the current process creation record, generated name, database OID, owner and verified project cluster. It never force-disconnects users. Historical databases without current-run provenance were intentionally retained.

### Optional local reproduction

No new installation is required. Use PowerShell 7 with PostgreSQL 18 binaries on PATH and no inherited database variables. The owner installation command above is only needed in a fresh workspace. Expect exit 0 at each gate.

```powershell
Set-Location -LiteralPath 'E:\Project\India ai open\1797832421911-twiggy_genie_v1\twiggy_genie_v1'
$env:Path = "$(Resolve-Path .\node_modules\node-win-x64\bin);$env:Path"
npm run verify
if ($LASTEXITCODE) { throw 'Workspace verification failed' }
npm run db:start
if ($LASTEXITCODE) { throw 'Local PostgreSQL unavailable' }
try {
  foreach ($gate in 'db:migrate','db:seed','test:db','test:auth','test:token') {
    npm run $gate
    if ($LASTEXITCODE) { throw "Failed $gate" }
  }
} finally { npm run db:stop }
```

Verify builds shared code and checks regressions. Start resumes dedicated storage. Migrate and seed check readiness. The three test commands use isolated real databases. Stop closes the project cluster. For manual local serving after build, start, migrate and seed, run npm run auth:local before stopping the database. This convenience command was NOT RUN separately. HTTP tests started the same Express factory on ephemeral loopback ports.

## 19–22. Traceability and readiness

- [x] M1 and applicable T1 signup, session rotation, logout, profiles, storage and isolation
- [x] Mandatory evaluator shape, atomicity and immediate local MCP resolution
- [x] M3 authentication foundation, persistent revocation, security cases and previous regression gates
- [x] Local cleanup, evidence and [traceability update](../REQUIREMENT_TRACEABILITY.md)
- [ ] Independent review and explicit Phase 4 authorization

DEFERRED to checkpoint H are public HTTPS, real TLS cookies in a browser, Neon and Vercel verification. Production cookie attributes were inspected locally. NOT RUN are later T1 cart, order, event and conversation endpoints, model workflows and full production MCP interoperability. Only the Phase 3 session termination action touched carts. Phase 4 is BLOCKED on owner approval. No deployment, repository creation or paid resources.

READY FOR INDEPENDENT PHASE 3 REVIEW
