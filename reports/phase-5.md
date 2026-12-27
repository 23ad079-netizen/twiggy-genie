# Phase 5 — Cart, restrictions and pricing

**Local gates passed.** [Pre-change baseline](phase-5-baseline.txt) · [Final verification including redacted A–D rows](phase-5-verification.txt) · [SHA-256 manifest](phase-5-files.sha256)

## 1–3. Acceptance, baseline and files

The owner accepted Phase 4 and explicitly authorized Phase 5. All 18 Phase 4 inventory hashes matched before editing. The baseline ran verify, db:start, db:migrate, db:seed, test:catalogue, test:db, test:auth, test:token and db:stop. Each returned 0. The original 132 cases and integration groups passed.

Added apps/server/src/commerce/{cart,policy,pricing,receipts}.ts, routes/cart.ts, tests/cart/{integration.mjs,interruption.mjs,policy.test.ts} and migration 0004_cart_recovery.sql. Updated the existing Express app, catalogue snapshot query, Drizzle mappings and journal, root scripts, database runner, integrity checker, roadmap and traceability matrix. The manifest covers the changed files and evidence excluding itself and generated artifacts. No new dependency, install, tool registration or checkout workflow.

The existing cart constraint rejected every unfamiliar allergen. The [migration](../packages/db/migrations/0004_cart_recovery.sql) allows distinct nonblank unresolved strings only alongside a durable block and continues validating all other fields. Dish metadata remains strict. A nullable edit_context object on requests stores the profile and policy revisions missing from the existing before, merged and result cart-version fields. Earlier migrations are unchanged.

## 4–5. Cart service and restriction semantics

GET on a new account returns null IDs, no lines, zero versions, zero total and no ETA without creating a cart. The first valid edit creates an ACTIVE row under the profile lock. The existing unique partial index additionally enforces one active cart per user. A policy-only cart may have no restaurant. Ordinary edits, removal of the last item and explicit restaurant replacement retain that cart ID. Only the existing explicitly confirmed session end abandons it.

| Action | Verified behavior |
|---|---|
| add | Default one, merge matching dish quantities, reject combined quantity above 99 |
| set | Existing line, explicit quantity and expected version, acknowledge its live price |
| remove | Require expected version and line, preserve constraints even when blocked, closed or unavailable |
| swap | Replace replace_dish_id with dish_id, inherit quantity unless explicitly supplied, merge with a matching destination |
| replace_cart | Only explicit restaurant switch, remove previous lines atomically with the validated replacement |
| restrict | Persist limits or an explicit block independently of items |

The four supported diets form nested allowed sets. Intersection selects the stricter of Jain, veg, eggetarian and nonveg. Known allergen aliases normalize before a sorted union. Maximums for budget and ETA take the minimum and the spice floor takes the maximum. Profile restrictions remain independently enforced. The view reports combined effective limits. Explicitly resolving unknown cart tags requires a nonempty known clarification. Known exclusions and all hard caps survive. Profile-level unknowns remain blocking until a deliberate profile correction. policy_blocked flags explicit or unresolved uncertainty. A concrete incompatibility such as ALLERGEN is also a veto through blockers even if policy_blocked is false.

## 6–8. Transaction boundaries, eligibility and pricing

**A — policy.** Validate the complete strict Edit shape before writing. Resolve the credential, serialize keyed requests on owner, operation and key, inspect the durable receipt, then lock profile and ACTIVE cart. Merge policy independently of dish lookup and caller version checks. On change increment policy_revision and version and void LIVE confirmations. Reserve the original target and revision context, recheck credentials and commit. A restrict operation completes here. The subsequent read derives current blockers without writing any lines.

**B — items.** Reauthenticate, reacquire the key and receipt, lock the profile and same active cart, compare caller version against the pre-merge version and current state against the post-merge cart, profile and policy revisions. Lock cart lines, then restaurant rows and dishes in stable ID order. Stage item writes in the transaction, read the resulting basket and sample database time after locking. Invalid replacements roll back without exposing intermediate lines. Revalidate identity before commit. Successful item changes advance the version, invalidate confirmations and finish the receipt atomically. A failed B cannot roll back A.

The Phase 4 evaluator projects each current line with all other lines exactly once. It rechecks city, pin or centroid, IST hours, stock, diet, allergen metadata, spice, price, quantity and full ETA. NO_LOCATION produces null cart ETA and blocks addition. Explicit removal may leave other blockers. Restorative replacements must satisfy the resulting basket. Unknown or unsafe rows are never approved by a flag.

Live prices, line values, subtotal and caps use integer paise checked against the supported integer range. Zero fees and taxes. Inclusive caps permit equality. Strict under ₹688 becomes ₹687.99. Travel plus maximum preparation determines basket ETA. Views preserve observed prices and version. A live change from ₹343 to ₹344 showed ₹344 and PRICE_CHANGED while storage remained 34,300 paise. An add failed. Explicit set acknowledged 34,400 paise. Other stale lines retain their own warnings.

## 9–12. Replay, concurrency, invalidation and HTTP

Receipts scope UUID keys by authenticated owner and CART_EDIT. SHA-256 binds normalized defaults, aliases, sorted exclusions, version and action parameters. Header and body keys must agree. Same key with changed payload produces 409. A completed replay reads current state with original applied_version. Unkeyed adds are never automatically retried.

PENDING resumes B only against its original active cart and exact revision context. A predictable 409 or 422 rolls back the item savepoint and records a terminal rejection. A transient database fault rolls back all of B, leaving A recoverable. A forced exception during receipt completion demonstrated no surviving line or B version increment. Recovery applied the edit once. A separate test confirmed that restoring stock cannot turn a previous rejection into a purchase-intent mutation on replay.

Simultaneous versioned edits produced one 200 and one 409. Concurrent first edits produced one active cart. Identical keys and semantically equivalent defaulted payloads each produced one committed change. The same key on another account had independent scope. Suspended edits refused an abandoned cart, its replacement and intervening policy changes.

| HTTP request | Observed response |
|---|---|
| GET /api/cart with WEB session | 200 shared Cart schema, live view, no write |
| POST /api/cart/items with WEB session, matching Origin and X-CSRF-Token | 200 shared Cart on valid Edit |
| Scoped internal GENIE bearer and no cookie | 200 read and edit |
| Missing, expired or revoked identity | 401 |
| Missing CSRF or external HOST bearer on internal REST adapter | 403 |
| Forged ownership, price, total, approval, malformed combinations or conflicting keys | 400 |
| Stale version, mixed restaurant or key conflict | 409 |
| Invalid dish, unsafe basket, price discrepancy or quantity overflow | 422 |

The logger assertions allowed only request ID and status. The evaluator token contract and shared MCP schemas remain unchanged. The receipt and cart contain no credential values.

## 13–14. Independent PostgreSQL evidence

The final log includes JSON snapshots labeled A, B, C, C identical and D. Database money below is paise. Identifiers for users, grants, receipts and carts are omitted.

| Scenario | Before | After and independent comparison |
|---|---|---|
| A — two portions | Search projected ₹686 and 10 minutes at the R001 pin | D0001 quantity 2, observed 34,300, version 2, policy 0. Menu and cart matched ₹686 and 10 minutes |
| B — failed swap plus tree-nut exclusion | D0003 quantity 1, observed 34,300, cart 2, policy 1, veg, cap 100,000, LIVE test confirmation | Invalid replacement D9999 rejected. Same line and price, cart 3, policy 2, tree_nut persisted, confirmation VOID, ALLERGEN blocker, receipt REJECTED:422:UNKNOWN_DISH |
| C — simultaneous identical keyed adds | No active cart or completed request | One D0001 at quantity 1, version 1, one DONE receipt with before 0, merged 0, result 1 |
| D — process interruption | Child process exited deliberately with code 75 at the next connection acquisition after A. PENDING, no lines, cart 1, policy 1, peanut exclusion, cap 70,000 | Independent HTTP server resumed from persisted state. DONE, D0001 quantity 1, cart 2, policy 1, unchanged exclusion and cap. Replay left one line |

The interruption test used real processes and PostgreSQL. The original worker terminated and a separate running application instance handled recovery. Lost response semantics were exercised by retrying a committed key after later edits. No packet-loss simulator was used. Confirmation rows were isolated SQL fixtures only.

## 15–19. Execution, regressions and corrections

Commands ran from the project root with the pinned Node 24.24.0 runtime. The final log contains command output and wrapper exit codes. Counts exclude repeated development and baseline runs.

| Command | Exit | Result |
|---|---:|---|
| npm run verify | 0 | PASS all chained gates |
| npm run typecheck, npm run lint, npm run format:check, npm run build | 0 each | PASS via verify, 51 source files checked and browser bundle scanned |
| npm run test:contracts, npm run test:support, npm run test:seed | 0 each | PASS 14, 17 and 5 Vitest cases |
| npm run test:integrity -- --installed | 0 | PASS direct pins, workspaces, historical sources |
| npm run db:start, npm run db:migrate, npm run db:seed | 0 each | PASS existing cluster, migration replay and unchanged seed |
| npm run test:catalogue | 0 | PASS 27 Vitest and 8 integration groups |
| npm run test:cart | 0 | PASS 11 real database/HTTP groups |
| npm run test:policy | 0 | PASS 10 Vitest and 8 database/HTTP groups |
| npm run test:db | 0 | PASS 34 database groups including recovery and restoration |
| npm run test:auth, npm run test:token | 0 each | PASS 13 and 14 groups |
| npm run db:stop | 0 | PASS all seven final-run disposable databases removed, cluster stopped |

**73 Vitest cases and 88 integration checks/groups passed**, including 29 new cases/groups. Negative checks included all four dietary profiles, contradictory safety labels, unresolved restrictions, permission and price forgery, ETA and budget boundaries, post-search closure or stock loss, overflow, stale tabs, invalid resolution, interrupted writes and cross-user isolation.

The initial direct migration applied 0004 once. The final development replay had zero outstanding steps and fresh test databases applied the complete journal. Original dataset and Phase 1 probe evidence were preserved. 73 unchanged baseline hashes and the updated Phase 5 traceability digest passed. Root lock SHA-256 remains 56519F19994A81508CC913F360D517A09361120B0149E5A4E2693C63874EED06.

**Corrected development failures.** The first compiler check surfaced optional allergens and a potentially array-valued key header. Added explicit narrowing and fixed an unused binding. The initial keyed rejection path left denied edits pending. Savepoint-backed terminal receipts now prevent later execution under changed availability. A test-only SQL trigger initially had malformed dollar quoting. Named delimiters fixed the injection fixture. The direct cart rerun and full suite passed. Early exploratory shell runs did not retain each nested command's exit code. Final gate codes above are independently recorded.

### Optional PowerShell reproduction

No dependency installation is necessary. Use the existing local PostgreSQL binaries without unrelated PG or database URL variables.

```powershell
Set-Location -LiteralPath 'E:\Project\India ai open\1797832421911-twiggy_genie_v1\twiggy_genie_v1'
$env:Path = "$(Resolve-Path .\node_modules\node-win-x64\bin);$env:Path"
npm run verify
if ($LASTEXITCODE) { throw 'Workspace verification failed' }
npm run db:start
if ($LASTEXITCODE) { throw 'Project cluster unavailable' }
try {
  foreach ($gate in 'db:migrate','db:seed','test:catalogue','test:cart','test:policy','test:db','test:auth','test:token') {
    npm run $gate
    if ($LASTEXITCODE) { throw "Failed $gate" }
  }
} finally { npm run db:stop }
```

## 20–23. Traceability and acceptance

- [x] Phase 4 accepted, baseline and original inputs verified.
- [x] M2 live cart and six actions, M4 restriction persistence and M5 deterministic pricing and eligibility. [Traceability](../REQUIREMENT_TRACEABILITY.md) · [Roadmap](../IMPLEMENTATION_ROADMAP.md)
- [x] Applicable T6 cart cases and all four mandatory row comparisons passed.
- [x] T1 authentication, T2 catalogue and previous local regressions preserved.
- [x] Disposable database cleanup verified. No new dependency, billing, hosting or inference calls.
- [ ] Independent review and explicit authorization before Phase 6.

DEFERRED — hosted checkpoint H. NOT RUN — production preview, confirmation issuance or consumption, order placement, lifecycle, production MCP registration and agent security. Future agent actions must verify the trusted turn fence under both transaction locks. Cart/profile version checks do not establish that fence. Checkout must independently revalidate live state and every blocker. Phase 6 remains BLOCKED on owner approval.

READY FOR INDEPENDENT PHASE 5 REVIEW
