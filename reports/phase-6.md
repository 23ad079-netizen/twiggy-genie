# Phase 6 · Preview, checkout and order lifecycle

## 1. Acceptance and baseline

The owner accepted Phase 5 and authorized Phase 6 only. Before implementation, all 21 entries of the Phase 5 SHA-256 inventory matched. [Baseline](phase-6-baseline.txt) records Node 24.24.0, the previous trace pin, installed dependency and dataset checks, 73 Vitest tests and 88 integration groups/checks passing. I reviewed the existing pricing, grant, policy, receipt, confirmation, approval, order and history paths. Cart restriction transaction A and edit transaction B are unchanged. A rejected swap still commits the new exclusion and invalidates the earlier quote.

## 2. Implementation and files

The [inventory](phase-6-files.sha256) lists source, documents and evidence, excluding itself and generated builds. Under apps/server/src, app.ts mounts routes/orders.ts. Commerce logic lives in commerce/preview.ts, checkout.ts and orders.ts. auth/quote-envelope.ts supplies server-only recovery. Database migration 0005_confirmation_guard.sql and meta/_journal.json add confirmation immutability and envelope cleanup. package.json and scripts/database.mjs expose the two isolated suites in tests/orders/integration.mjs. scripts/integrity.mjs pins the revised REQUIREMENT_TRACEABILITY.md. IMPLEMENTATION_ROADMAP.md records the review boundary. No dependency or lockfile change.

## 3–4. Preview, binding and expiry

The service resolves the principal from credentials, locks profile and active cart, checks the optional expected version and locks catalogue inputs and the LIVE row. It uses the Phase 5 cart projection under lock. Every concrete blocker vetoes issuance, including unresolved exclusions, diet, allergen, observed price, closure, availability, missing location, spice, quantity, whole-basket budget and ETA. An empty basket cannot issue a quote. A replacement preview voids the previous capability. Quote includes the exact cart and a pin or centroid label. The destination stays in owner-scoped storage.

Snapshot v1 binds owner, cart/version, policy revision, profile revision, destination and location source, restaurant revision, sorted dish IDs/revisions/names, quantities, observed and current prices, line amounts, constraints, evaluated cart, integer paise subtotal/fee/total, ETA, stage, prior reference and deadline. Centroid estimates use the same city average as catalogue evaluation. A fresh 32-byte secret leaves the service in Quote only. The confirmation stores its digest. The guard rejects changes to issued contents and terminal rows. Checkout recomputes and compares the entire structure. The original deadline is issuance plus 300 seconds. Reaching it is too late. Production samples PostgreSQL time after locks and checks wall time again on consumption. Only test mode accepts the injected clock.

## 5. Approval protocol

Submitting FINAL attests approval for an external host unless approved=false. This cannot prove independent human approval. Through 200,000 paise the ordinary stage suffices. Above it, the first transaction consumes FINAL, records its approval and returns EXTRA_REQUIRED with a fresh secret, identical contents, linked parent and original expiry. EXTRA requires approved=true, a consumed matching FINAL and its approval record. The second request repeats policy checks. Refusal, expiry and stale quotes cannot create orders. Each approval has a unique owner/turn. Tests include the actual six D0001 basket at ₹2,058, a reduced ₹2,000 cap before the second approval and a fresh successful sequence after restoring sufficient budget.

## 6–8. Placement, retry and immutable records

For keyed placement an owner/operation/key transaction advisory lock reserves the operation before business locks. The service checks the receipt under lock, then profile → active cart → restaurant (including ordered centroid inputs when needed) → sorted dishes and items → LIVE confirmation. Conditional consumption must return exactly one row. The same transaction records approval, inserts order and items, snapshots the destination and amounts, appends PLACED, schedules +15 seconds, closes the exact cart version and writes the receipt. Foreign keys bind ownership and unique cart and confirmation references prevent duplicate purchases. Business denials return a transaction outcome so expiry or voiding commits before an HTTP error. Exceptions roll everything back.

The header maps to request_id. Conflicting identifiers fail. A completed equivalent keyed retry returns Tracking for the original order, with no new purchase. A different payload conflicts. Omitted ordinary approval normalizes to true. Used unkeyed IDs fail. A lost EXTRA response returns REPREVIEW_REQUIRED on keyed replay. Start over with a new preview and approvals. No automatic second purchase. A later catalogue rename, reprice and address change left the original order projection equal. Database guards rejected direct order and item edits.

## 9. Encrypted recovery

sealQuote and recoverQuote require an internal GENIE grant, owned PENDING conversation, matching turn and live confirmation. Configure server-only QUOTE_KEY as canonical base64 of 32 random bytes and QUOTE_KEY_VERSION as a 1–32 character alphanumeric, underscore or hyphen label before Genie integration. No keys were provisioned. Tests use ephemeral in-memory values. The implementation uses [Node crypto](https://nodejs.org/docs/latest-v24.x/api/crypto.html) AES-256-GCM with a fresh 12-byte nonce, 16-byte tag and authenticated format/version, owner, conversation, turn, display UUID, confirmation reference and expiry. See [OWASP storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html). Recovery checks the separate verifier. Wrong scope fails closed. Unrecoverable owned material requires re-preview. Consumption or invalidation removes ciphertext transactionally. Envelope operations prune up to eight expired entries for the owner. External hosts keep their own capability.

## 10–12. Lifecycle and HTTP

Tracking and cancellation take the same owner-scoped order lock, sample time and append all due edges at their scheduled instants. Persisted creation time anchors +15 ACCEPTED, +45 PREPARING, +90 OUT_FOR_DELIVERY and +150 DELIVERED in demo seconds, independent of ETA minutes. Status, next_due_at and sequence commit together. PLACED and ACCEPTED allow cancellation. CANCELLED clears the deadline and is idempotent. Denied cancellation still commits elapsed history.

Loopback Express tests exercise POST /api/orders/preview, POST /api/orders, GET /api/orders/{order_id}, POST /api/orders/{order_id}/cancel and GET /api/orders/{order_id}/events. Existing cookie, origin and CSRF checks apply to browser writes. Foreign orders return 404. SSE replays after Last-Event-ID, resets invalid cursors and waits only for a due transition inside the 20-second ceiling. It releases SQL before waiting and aborts on disconnect. Cancellation elsewhere becomes visible at reconciliation or reconnect. No background polling or worker.

## 13–15. Database evidence, races and rollback

[Verification transcript](phase-6-verification.txt) contains the following redacted SQL projections, read outside the mutation transaction. The isolated tests use original R001 and D0001 records unless explicitly changing disposable rows. Exact prices, clock advances, tampered rows, availability changes, alternate opening hours and fault triggers are test fixtures only.

| Scenario | Before | Observed outcome |
|---|---|---|
| A | ACTIVE, FINAL LIVE, zero approvals and orders | CHECKED_OUT, FINAL USED, one approval, one item, one order, PLACED history and receipt |
| B | 199999, 200000 and 200001 paise, each with zero orders | First two used one approval each. At 200001 FINAL USED and EXTRA LIVE shared contents and deadline, one approval and zero orders. Second approval produced exactly one order |
| C | Two simultaneous placements on each fresh preview | Same key returned 200/200 with the same ID. Distinct keys returned 200/409. Each cart had one approval, purchase, item, initial history and receipt |
| D | Valid LIVE preview, no orders | Repricing voided the quote immediately. Restoring price did not revive it. No purchases |
| E | PLACED, due at 15 | New Express instance and independent pool at +151 recovered offsets 0, 15, 45, 90, 150 once each and a null deadline |
| F | Two separate stale PLACED rows | At 44.999 history ended CANCELLED with null deadline. At 45 HTTP 409 left PLACED, ACCEPTED, PREPARING persisted with next due at 90 |

Independent pools raced tracking against cancellation at preparation and concurrent multi-step recovery. The tests also race checkout with a versioned edit and with a profile cap, asserting a serial outcome. In the final run the versioned edit lost to checkout. The profile cap won against checkout, leaving ACTIVE, FINAL VOID and zero purchases. Fault triggers at approval_events, order_items, order_status_history and requests each returned 503. Queries after each showed ACTIVE, FINAL LIVE, zero approvals, orders and items, no history and no placement receipt. Retrying after removal committed once.

## 16–19. Verification and integrity

Final statuses below refer to the [full run](phase-6-verification.txt). Counts distinguish individual Vitest tests from grouped database and HTTP checks. Earlier diagnostic runs are excluded.

| Command | Exit | Result |
|---|---:|---|
| npm run verify | 0 | PASS, including the following chained gates |
| npm run typecheck, npm run lint, npm run format:check, npm run build | 0 each | PASS, workspace builds, source boundaries and browser bundle scan |
| npm run test:contracts, npm run test:support, npm run test:seed | 0 each | PASS, 14 + 17 + 5 Vitest |
| npm run test:integrity -- --installed | 0 | PASS, 73 original hashes, separate Phase 6 trace pin, workspace links and installed direct pins |
| npm run db:start, npm run db:migrate, npm run db:seed | 0 each | PASS, dedicated loopback cluster and unchanged seed |
| npm run test:catalogue | 0 | PASS, 27 Vitest and 8 groups |
| npm run test:cart, npm run test:policy | 0 each | PASS, 11 groups plus 10 Vitest and 8 groups |
| npm run test:checkout | 0 | PASS, 29 groups |
| npm run test:lifecycle | 0 | PASS, 9 groups |
| npm run test:db, npm run test:auth, npm run test:token | 0 each | PASS, 34, 13 and 14 checks/groups |
| npm run db:stop | 0 | PASS, 9 current-run disposable database removals verified before shutdown |

Total 73 Vitest tests plus 126 checks/groups, including 38 new groups. The 161 baseline tests and groups passed again. Seed source digest e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6 covers 120 restaurants and 3,000 dishes. Original dataset, expectations and evaluator contract preserved. The confirmation suite exercises missing, fabricated, foreign, superseded, expired, refused, used, changed, forged and tampered cases. Recovery tests cover independent pools, wrong owner, turn, conversation and display, corrupt ciphertext, missing/rotated key and exact expiry. Logs are checked for issued secrets and Quote for address leakage.

## 20. Failures and corrections

- FAIL during [server compilation](phase-6-envelope-build.txt). The narrow pg wrapper exposes rows only. The envelope insert now returns its confirmation reference and checks one returned row. Full build passed.
- FAIL in [checkout run 2](phase-6-checkout-2.txt). The test anticipated 422 on a price update. Existing migration 0002 immediately voids the quote on catalogue write. The test now asserts durable VOID and 409 INVALID_CONFIRMATION, with separate 422 preview rejection and restoration checks. [Run 3](phase-6-checkout-3.txt) passed the then-current 26 groups. The final suite adds evaluator centroid, unavailable destination and actual PostgreSQL clock coverage.
- [Initial lint](phase-6-lint-initial.txt) exited 0 with style suggestions. Applied template and index lookup changes and reran formatting and lint. Earlier partial runs are retained for chronology.

## 21–24. Traceability, acceptance and next boundary

- PASS · T3 request-driven five-state history, scheduled timestamps, independent application invocation, concurrent reconciliation, cancellation races and replay. Restart here uses a fresh application and pool against persisted rows in the same test process.
- PASS · T5 production preview, exclusive expiry, owner isolation, snapshot checks, single consumption, keyed recovery, immutable placement and rollback.
- PASS · Applicable T6 catalogue and cart regression, exclusions after failed mutation, forged amount rejection, integer thresholds and over-budget denial. The cross-product safety checks run in the underlying catalogue and policy suites.
- PASS · Local REST and SSE foundation, HOST and evaluator service calls, encrypted Genie persistence, regression and cleanup. No outstanding local FAIL or BLOCKED gate.
- DEFERRED · Hosted routing, pooling, cold starts, stream duration and disconnect behavior at checkpoint H. The local abort and cursor checks do not establish hosted behavior.
- NOT RUN · Production MCP registration or interoperability, agent and frontend acceptance, external inference, deployment and publication. No paid resources or new packages used.
- Phase 7 may adapt these services only after independent review and explicit approval. For Phase 8 the internal turn argument is a server-only integration seam. The controller must verify a distinct explicit user event against displayed owner, conversation, pending quote and turn, claim a durable lease, check revision and fence before mutation, and recover by keyed receipt on takeover. Persist the envelope before enabling approval. Never accept a model-supplied approval, turn or capability. No controller is present.

[Requirement matrix](../REQUIREMENT_TRACEABILITY.md) · [Roadmap](../IMPLEMENTATION_ROADMAP.md)

READY FOR INDEPENDENT PHASE 6 REVIEW
