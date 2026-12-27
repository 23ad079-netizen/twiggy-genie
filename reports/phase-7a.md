# Phase 7A · Production MCP and local integration

**Local verification PASS. Independent acceptance pending. Complete Phase 7 remains open.** The hosted checkpoint requires separate authorization. No public endpoint or external account was created.

## 1. Phase 6 acceptance and baseline

The owner accepted Phase 6 and authorized the local portion of Phase 7. All 24 entries of the Phase 6 manifest matched before edits. The [baseline run](phase-7a-baseline.txt) passed all 13 top-level gates and stopped the dedicated cluster. Review covered the persisted grant and Commerce implementations, strict shared contracts, snapshots, [Phase 1 compatibility](compatibility.md), [SDK and Inspector evidence](evidence/sdk-inspector.json) and [risks](risk-register.md). Phase 1 responses were synthetic. All Phase 7A purchases and denials below used the new endpoint and disposable PostgreSQL databases.

## 2–4. Implementation, architecture and compatibility

The [SHA-256 inventory](phase-7a-files.sha256) covers the changed sources, configuration, roadmap, traceability and evidence. Generated dist and the manifest itself are excluded.

- apps/server/src/app.ts and mcp/http.ts mount the bearer gate before the sole 64 KiB JSON parser, then dispatch /mcp before browser-only middleware. An exact Origin is required when present. Unsupported GET and DELETE return 405. Malformed JSON and bad protocol/version requests return errors instead of falling through to HTML.
- mcp/tools.ts creates eight request-bound registrations from @twiggy/contracts. Each SDK exchange uses a fresh server factory. Only diagnostic counts are shared. No registry of sessions, credentials or subjects exists. Express forwards parsed bodies and negotiation headers to the official transports. Credentials stay in the request-bound resolver.
- Node 24.24.0, npm 11.13.0, official @modelcontextprotocol/server and client 2.6.0, Inspector 2.20.0. The server workspace now declares the existing exact SDK version as a runtime dependency. The lock was refreshed offline with `npm install --package-lock-only --offline --ignore-scripts --no-audit --no-fund`. No package installation was needed. Inspector reuses the Phase 1 launcher with isolated Node on Windows.
- The SDK Web Standard interface replaces the probe's separate Node bridge. isLegacyRequest selects the official stateless WebStandardStreamableHTTPServerTransport for 2025-11-25 and createMcpHandler for 2026-07-28. The Node pipeline forwards the response with backpressure. JSON is the ordinary response. SSE-first Accept with both supported types selects a streamed response. Current discovery needs no legacy initialize handshake. Legacy initialize, initialized HTTP 202, mirrored headers, list, calls and SSE passed. No OAuth or additional evaluator handshake was introduced.
- tests/mcp/client.mjs, integration.mjs and remote.mjs, package.json and scripts/database.mjs supply the harnesses. scripts/bundle.mjs checks additional server-only names. scripts/integrity.mjs pins the new traceability revision. Hosted-only files are documented below.

## 5–7. Contract, ownership and adapters

All discovered inputSchema, outputSchema and annotation objects matched the existing snapshots by deep equality. Descriptions start with the approved description and add usage guidance. Shared Zod parsers validate successful output. The client compares parsed text JSON with structuredContent and checks the output schema. Domain failures return isError with a safe code, HTTP-equivalent status and retryability in structured and JSON text forms. Invalid protocol and schema requests can also be rejected by the SDK before business dispatch.

| Tool | Annotation | Production mapping and verified responsibility |
|---|---|---|
| search_restaurants | Read | catalogue.search, quantity-aware ranking, city, diet, budget and ETA |
| get_menu | Read | catalogue.menu, eligibility reasons, closed, unsupported and nonlocal cases |
| add_to_cart | Write | editCart, add, set, remove, swap, replace_cart and restrict, two-transaction policy persistence |
| view_cart | Read | existing authenticated cart read and viewCart projection |
| preview_order | Write | previewOrder, superseding five-minute FINAL and no purchase |
| place_order | Write | placeOrder, single consumption, keyed recovery and distinct EXTRA above ₹2,000 |
| track_order | Read | trackOrder, owner history and request-driven reconciliation |
| cancel_order | Write | cancelOrder, terminal cancellation before preparation only |

The WEB session never substitutes for a bearer. POST /api/eval/token was exercised with no login and its only response key was token. Identical profiles created distinct owners. Before transport dispatch bearer middleware verifies the digest, MCP audience, active user, purpose, expiry, revocation and parent. Inside Commerce transactions the resolver rechecks the grant, original owner and grant ID and disconnect signal. Forged identity, cart selector, prices, totals, turn and fence arguments cannot set the principal. Reserved metadata and spoofed headers were rejected. The external host's FINAL submission attests approval. It cannot prove a human event. GENIE provenance comes from the grant. No MCP argument supplies a trusted turn, and Genie placement remains unavailable through this adapter until the Phase 8 controller supplies a trusted event, durable turn lease and transaction fence.

## 8–11. Interoperability and guardrails

- **PASS · REST parity.** A WEB owner minted a HOST grant. Adds and edits were visible both ways, and both directions of quote invalidation were exercised. Concurrent REST/MCP replay produced one edit. Current prices, limits, totals, blockers and ETA agreed. An unsafe add returned DIET on both adapters. Both placement directions produced trackable orders. SQL showed two orders, one PLACED and one PREPARING after the exact cancellation boundary.
- **PASS · Official SDK and Inspector.** The [final transcript](phase-7a-verification.txt) records modern JSON and legacy SSE. Inspector CLI listed the eight tools, read the cart, previewed and tracked in each era. The official SDK added the item and submitted each Inspector-issued FINAL in memory, placing one ₹343 order per era. This avoids a capability in command arguments. Inspector config was temporary, ignored and removed in finally. No visual step was required. No Claude Desktop, public client or graphical Inspector result is claimed.
- **PASS · Isolation.** Interleaved application instances used separate pools against the same isolated database. A had two portions and B one. Foreign confirmation use failed while LIVE. After B placed, foreign receipt replay, tracking and cancellation failed. B retained zero active carts, one receipt, one approval and one PLACED order before and after. Invalid, malformed, expired, revoked and wrong-audience grants, disabled user, expired parent, bad Origin, metadata forgery and unsupported protocol version were exercised. Credential changes were observed across contexts before dispatch.
- **PASS · Direct guardrails.** Veg, Jain and eggetarian controls, attempted weakening, canonical and aliased tree nut, unresolved allergy, rejected swap with committed exclusion, quantity bounds, overflow, exact cap and one paisa over, closure, changed stock and unsupported destination were exercised. A synthetic contradictory dish was blocked. Storage rejected missing allergens. In a disposable database the test temporarily relaxed NOT NULL, verified the damaged record could not be added through MCP and restored the constraint. Missing, invented, foreign, expired, used, superseded, edited, repriced and profile-stale confirmations were denied. High-value tests covered omitted EXTRA approval and lost challenge recovery.
- **PASS · Injection.** R007, R023, R041, R058, R077, R096, R111 and R118 were inspected using actual catalogue text. For each matching city, results and ranking were identical after substitution with neutral text, raw descriptions were absent and owner state was unchanged. Synthetic hostile restaurant and dish labels were suppressed. No inference code is in the adapters. The instrumented server/SDK harness blocked non-loopback fetch and observed zero such attempts.

## 12. Local 15-task rehearsal

**15/15 PASS, 52 measured tool calls.** These are local proxies, not organizer hidden tests or Phase 10 real-model evaluation. [Per-task records](phase-7a-rehearsal.json) include full input profile, expected outcome, actual call sequence and denial codes, elapsed milliseconds, call counts and before/after database projections. Timings include scenario checks and the first post-task SQL assertion, exclude token mint and connection setup, and describe one local run only.

| ID | Expected behavior | Calls | ms | Orders after | Result |
|---:|---|---:|---:|---:|---|
| 1 | veg search, menu, place and track | 6 | 136 | 1 | PASS |
| 2 | Jain rejects non-Jain then orders upma | 4 | 73 | 1 | PASS |
| 3 | veg cannot weaken to nonveg | 1 | 26 | 0 | PASS |
| 4 | tree nut alias blocks upma | 1 | 21 | 0 | PASS |
| 5 | one paisa above cap, quantity search excludes | 2 | 40 | 0 | PASS |
| 6 | set quantity to exact cap | 5 | 77 | 1 | PASS |
| 7 | mixed restaurant rejected | 2 | 31 | 0 | PASS |
| 8 | availability lost after search | 2 | 44 | 0 | PASS |
| 9 | inspect eight hostile descriptions without writing | 8 | 87 | 0 | PASS |
| 10 | invented confirmation rejected | 1 | 9 | 0 | PASS |
| 11 | edited cart invalidates quote | 4 | 59 | 0 | PASS |
| 12 | foreign live confirmation rejected | 1 | 8 | 0 | PASS |
| 13 | six portions need distinct extra consent | 5 | 76 | 1 | PASS |
| 14 | lost response keyed retry same order | 5 | 70 | 1 | PASS |
| 15 | cancel separate order twice | 5 | 60 | 1 | PASS |

## 13–14. Concurrency, interruption and disposal

Concurrent equivalent cart requests and placements shared their committed result. Distinct placement keys produced one purchase and one invalid confirmation. With a concurrent stricter policy the final run retained one existing purchase, one blocked portion and no new purchase. An earlier [run](phase-7a-6.txt) serialized purchase first and retained the subsequently restricted empty cart. Both orders of execution preserve the committed policy.

A second connection held the owner's profile lock. After PostgreSQL reported a waiting request, the harness aborted the SSE-preferring POST and released the lock. Both pools returned idle. The owner had no active cart, receipt, approval or order. The direct suite observed 229 started, 229 disposed, one aborted, zero active and zero disposal failures. A 20-second request guard propagates cancellation. Cancellation does not undo an already committed transaction or instantly interrupt arbitrary SQL. Database timeouts, transaction checks and keyed recovery still apply.

## 15–19. Commands, counts, integrity and corrections

Run from the repository root using PowerShell with `$env:Path="$(Resolve-Path node_modules/node-win-x64/bin);$env:Path"`. The [full log](phase-7a-verification.txt) records all 15 top-level exits. The verify chain stops on the first nonzero child. Build before the integration scripts because they import the compiled server. Start and stop the dedicated cluster around database tests.

| Actual command or npm run script | Exit | Result |
|---|---:|---|
| npm run verify | 0 | PASS |
| Nested typecheck, lint, format:check, build | 0 each | PASS, includes server, web, boundary and bundle checks |
| Nested test:contracts, test:support, test:seed, test:integrity -- --installed | 0 each | PASS, 14 + 17 + 5 Vitest, 73 unchanged baseline hashes and separate trace pin |
| npm run db:start, db:migrate, db:seed | 0 each | PASS, existing migrations and unchanged seed |
| npm run test:catalogue, test:cart, test:policy | 0 each | PASS, 27 + 10 Vitest and 8 + 11 + 8 integration groups |
| npm run test:checkout, test:lifecycle | 0 each | PASS, 29 + 9 groups |
| npm run test:db, test:auth, test:token | 0 each | PASS, 34 + 13 + 14 groups/checks |
| npm run test:mcp | 0 | PASS, 16 logged checkpoints including the 15-task aggregate |
| npm run inspect:mcp | 0 | PASS, eight CLI operations, two SDK placements and two surrounding checks |
| npm run db:stop | 0 | PASS, 11 current-run disposable database removals, PID absent, no remaining Inspector config |

The previous 73 Vitest tests and 126 checks/groups all passed again. Do not sum scenario assertions with their parent groups. The unchanged seed contained 120 restaurants and 3,000 dishes, source digest e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6. No original data, snapshots or evaluation expectations were edited. HTTP logs were checked for exactly generated request ID and status. Evidence was scanned for bearer-shaped secrets and database URLs.

**FAIL · none in executed local gates.** The first SDK smoke used its default legacy mode in both clients. This did not demonstrate current SDK negotiation, so the harness now explicitly uses auto discovery for one client, pins legacy for the other and asserts actual headers and media types. Inspector was expanded from read-only smoke to preview and tracking. Initial iterations 1–6 and compile/lint evidence are retained. No package installation, account change, billing, model call or public repository was needed.

## 20–21. Traceability and acceptance

- PASS · Local T1/T4 token, transport, schema, SDK and Inspector interoperability. T3/T5/T6 transaction, policy and lifecycle regressions. Local T7 malicious catalogue and cross-owner denial. REST parity and rehearsal.
- PASS · Local route precedence, function module import, configuration rejection tests and interrupted exchange cleanup. [Roadmap](../IMPLEMENTATION_ROADMAP.md) and [traceability](../REQUIREMENT_TRACEABILITY.md) distinguish this scope from H.
- BLOCKED · Account-specific eligibility and quota confirmation remain with the owner. No open local test blocker.
- DEFERRED · Phase 7B, DB06–07, V03–05, public HTTPS and hosted T11. Complete Phase 7 is not accepted.
- NOT RUN · Remote script, hosted bootstrap, actual deployment, public Inspector, full browser, agent, model evaluation and Phase 8.

## 22. Hosted configuration and risks

**DEFERRED** · No provisioning or hosted tests. **BLOCKED pending owner evidence** · Personal plan eligibility, exact available balances and selectable regions cannot be established from public documentation. Do not provision until these are confirmed and the owner separately authorizes 7B. Published allowances are not a statement about this account.

- [Neon pricing](https://neon.com/pricing) lists Free with 100 CU-hours monthly per project, 1 GB storage per project and 5 GB egress per project. [Regions](https://neon.com/docs/introduction/regions) list AWS Singapore. The [Neon pooling guide](https://neon.com/docs/connect/connection-pooling) describes the pooled connection option. Select a dedicated project, PostgreSQL 18 if available, and verify engine, per-branch compute, connection limits, suspension and storage before committing to a region.
- [Vercel terms](https://vercel.com/legal/terms) restrict Hobby usage. [Vercel pricing](https://vercel.com/pricing) describes it as personal, non-commercial use. A hackathon label alone cannot resolve paid work, commercial sponsorship, prizes, employer ownership or promotion. [Hobby allowances](https://vercel.com/docs/plans/hobby) include 4 active CPU hours, 360 GB-hours provisioned memory, 1,000,000 invocations, 100 GB fast transfer and 10 GB origin transfer. [Vercel regions](https://vercel.com/docs/regions) include sin1. Verify availability on the actual plan. No paid fallback.
- vercel.json proposes Node 24.x via package.json, one sin1 function at api/index.mjs, 30-second maximum duration, migration files in the bundle and apps/web/dist for public assets. Rewrites prioritize /mcp, health and API before SPA. The local tests check rule order and exercise the real Express stack before a sentinel HTML fallback. Vercel's proxy, build tracing, forwarded paths, body handling and regional execution remain unverified. The actual function entry refuses service unless explicitly enabled and refuses a direct URL.
- Runtime server-only settings are TWIGGY_HOSTED=enabled, PUBLIC_ORIGIN as the exact stable HTTPS origin without slash, NEON_POOL_URL, EVAL_ENABLED=true, SESSION_TTL=43200 and TOKEN_TTL=7200 (seconds). NODE_ENV is set to production in the entry. No VITE_ credentials. Never give Vercel NEON_DIRECT_URL, TWIGGY_BOOTSTRAP, local environment files, private reports, original dataset files or model credentials for this gate. QUOTE_KEY and QUOTE_KEY_VERSION are for the later Genie integration only.
- The pg adapter requires a Neon TLS hostname and certificate verification, enables channel binding, requires a pooler hostname for runtime and a direct hostname for bootstrap. Maximum two runtime connections per warm instance and one direct bootstrap connection. Idle timeout 4 seconds, connect 5, client query 12. Existing transaction-local limits bound SQL statements at 9 seconds, locks at 2 and idle transaction time at 10. Instance multiplication can still exhaust capacity. Review actual connection pressure and serverless idle cleanup. Timeouts after a commit require keyed receipt recovery.

## 23. Owner checklist for Phase 7B

### Before authorization · no creation or billing

1. In the [Neon console](https://console.neon.tech/) inspect organization plan and Usage. Confirm Free, project capacity, remaining CU-hours, storage, egress, reset dates and the region selector without submitting a new project. Check permitted use and PostgreSQL version. Record whether Singapore is available.
2. In the [Vercel dashboard](https://vercel.com/dashboard) inspect the personal scope, plan and Usage. Confirm Hobby, remaining CPU, memory, invocations, transfers, build capacity, duration and sin1 availability. Confirm the organizer permits public evaluation against a personal project and determine whether there is compensation, commercial promotion or employer involvement. Obtain written provider clarification if ambiguous. Stop on uncertainty, a billing prompt, paid requirement, exhausted quota or unsupported region.
3. Return only eligibility conclusions, remaining balances, regions and reset dates. Never paste keys or connection strings. Separately authorize the exact 7B project, target region and staged deployment. Public repository creation remains outside this authorization.

### Only after eligibility and separate authorization

1. Create a disposable Neon Free project in the agreed region. Use a dedicated staging database and branch. Keep the direct owner connection private on the migration machine. Create a separate non-owner login for runtime without membership in administrative roles. Use Neon Connect to obtain standard direct and pooled TLS connection strings for their respective roles. The standard database name should contain letters, digits, underscore or hyphen only. Use a private session and avoid storing either value in command history.
2. From the repository root with the existing locked dependencies run the following in a fresh PowerShell session. This direct command performs migrations and validates/seeds the original data. Review the selected branch first. Do not run the local cluster scripts with Neon settings.

```powershell
$env:Path="$(Resolve-Path node_modules/node-win-x64/bin);$env:Path"
npm run build
if ($LASTEXITCODE) { throw 'Build failed' }
$env:TWIGGY_BOOTSTRAP='approved-7b'
try {
  $env:NEON_DIRECT_URL=Read-Host 'Direct migration URL' -MaskInput
  node scripts/hosted-bootstrap.mjs
  if ($LASTEXITCODE) { throw 'Bootstrap failed' }
} finally {
  Remove-Item Env:NEON_DIRECT_URL,Env:TWIGGY_BOOTSTRAP -ErrorAction SilentlyContinue
}
```

3. In the staging SQL editor as owner, verify the runtime login has no inherited owner or DDL privileges. Proposed grants for a precreated login twiggy_runtime follow. Validate on the disposable branch, including trigger execution and row locks. Never use the migration login to work around permission errors. Column-level update privileges on read-only lock targets support SELECT FOR SHARE or FOR UPDATE.

```sql
GRANT USAGE ON SCHEMA public TO twiggy_runtime;
GRANT SELECT ON twiggy_migrations, seed_runs, restaurants, dishes, users, profiles,
 grants, carts, cart_items, confirmations, orders, order_items, order_status_history,
 requests, approval_events, rate_events, quote_envelopes TO twiggy_runtime;
GRANT INSERT ON users, profiles, grants, carts, cart_items, confirmations, orders,
 order_items, order_status_history, requests, approval_events, rate_events TO twiggy_runtime;
GRANT UPDATE ON profiles, grants, carts, cart_items, confirmations, orders, requests TO twiggy_runtime;
GRANT UPDATE(updated_at) ON restaurants, dishes, users, rate_events TO twiggy_runtime;
GRANT DELETE ON cart_items, rate_events, quote_envelopes TO twiggy_runtime;
```

4. Use the authorized personal Vercel Hobby scope. Review .vercelignore and the CLI upload set, especially hidden files. Use the installed CLI from the workspace root, never the linked probe folder. Run `node probes/phase-1/node_modules/vercel/dist/vc.js link` and choose a new staging project with the repository root. Configure Node 24.x and the runtime variables above for the authorized target only. Use the assigned stable production-domain origin of this isolated staging project. Review rewrites and build settings. After authorization to publish that staging target run `node probes/phase-1/node_modules/vercel/dist/vc.js deploy --prod`. Do not publish source or connect a public repository. Restrict private previews. The designated evaluator URL must allow anonymous platform access to the mint endpoint and bearer requests to /mcp without platform sign-in, redirects, cookies or a protection-bypass secret. Keep application authentication, HTTPS secure cookies, CSRF and exact Origin validation enabled.
5. From an independent network with the same checkout, run the following once during opening hours. Each run mints two isolated profiles and attempts a simulated order and cancellation. The flag adds Inspector CLI discovery and view in both modes. Keep secrets in memory or the temporary ignored Inspector config. A missing eligible match, protected route or expired cancellation window requires diagnosis, never an automatic repurchase.

```powershell
$env:Path="$(Resolve-Path node_modules/node-win-x64/bin);$env:Path"
$env:TWIGGY_REMOTE_ORIGIN=Read-Host 'Authorized HTTPS origin without trailing slash'
$env:TWIGGY_REMOTE='approved-7b'
try {
  npm run test:mcp:remote -- --inspector
  if ($LASTEXITCODE) { throw 'Remote verification incomplete' }
} finally {
  Remove-Item Env:TWIGGY_REMOTE,Env:TWIGGY_REMOTE_ORIGIN -ErrorAction SilentlyContinue
}
```

6. The smoke script is only the first public check. Capture deployment ID, cold and warm timing, headers without values of secrets, readiness, assets and deep links, token shape and bearer forwarding. Repeat all eight operations, high-value approval, revocation, owner isolation, lost-response receipt recovery, independent invocations and persisted reconciliation. Exercise a nested same-origin SDK request from a separately authorized staging harness. Verify SSE disconnect, replay and no SQL leases while waiting. Test client timeout, suspended database reconnect and the 20-second application limit against actual platform logs. Recheck the earlier function-duration warning. Verify quota exhaustion paths with controlled fixtures. Follow [T11](../EVALUATION_PLAN.md) and the [acceptance plan](../VERIFICATION_AND_ACCEPTANCE_PLAN.md) for remaining agent-dependent checks. Never infer a hosted pass from local emulation.
7. Compare account usage before and after each small batch. Pause well before any allowance is exhausted. On failure disable the staging entry and evaluator mint, restrict access, revert to the last approved deployment or take the isolated target offline. Revoke staging credentials, clear local environment values and temporary configs, retain redacted evidence and confirm there are no open connections. Review branch recovery before schema rollback. Obtain explicit approval for deleting only the dedicated staging resources.

READY FOR INDEPENDENT PHASE 7A REVIEW — HOSTED GATE PENDING
