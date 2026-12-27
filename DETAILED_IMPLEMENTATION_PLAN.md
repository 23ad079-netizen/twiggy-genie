# Detailed implementation plan | Twiggy Genie

This document specifies future work only. The [roadmap](IMPLEMENTATION_ROADMAP.md) indexes the phases. The [acceptance protocol](VERIFICATION_AND_ACCEPTANCE_PLAN.md) applies at every boundary. Each prerequisite includes independent acceptance of the previous report and explicit permission for this phase. Each exit requires the listed evidence and a stop for review. No automatic continuation.

Files are candidate repository-relative paths. Inside each section short paths are relative to its named module. Tests live in tests/unit, tests/integration, tests/security and tests/browser with phase-specific fixtures. npm commands below are proposed future script contracts to establish in 1B. Run them at repository root with the pinned toolchain. Do not treat missing scripts as passed checks. T1–T11 refer to [evaluation suites](EVALUATION_PLAN.md).

## Phase 1 — Environment, SDK, model and hosting feasibility

**Goal and scope.** Retire deployment and interoperability risks before application development. M1, M3, M4, M6 and engineering feasibility only. Requires approved planning documents and explicit permissions for external tests.

1. Follow [the complete execution checklist](PHASE_1_EXECUTION_PLAN.md) in order. Verify originals, environment and free account eligibility. Establish isolated probe workspace and pin a compatible matrix.
2. Define synthetic typed tool responses and two disposable principals. Verify stateless transport and cold/warm invocations without implementing commerce.
3. Test local inference, entitled hosted models and quota failure. Test Neon pooling and rollback separately.
4. Evaluate single-project routing, stream flush, disconnect, nested calls and public bearer access. Record evidence and decision before choosing exact config.

**Files and invariant.** probes/web, probes/api, probes/transport, probes/models and reports/phase-1.md. No real credentials in artifacts or business logic in probes.

**Verification.** Unit-test schema and provider adapters. Integrate SDK and isolated DB. Reject crossed identities, malformed calls and over-budget inference reservations. Manually inspect Inspector and externally test route matrix. Use the exact inventory and HTTP commands in the checklist.

**Exit.** ACCEPTED FOR LOCAL IMPLEMENTATION — HOSTED VERIFICATION PENDING. Hosted requirements move to H.

## Phase 1B — Foundation and test infrastructure

**Goal and scope.** Establish reproducibility for M1–M6 and engineering. Requires accepted Phase 1 matrix. Keep repository local until authorized and unlock evidence verified.

1. Establish npm workspaces, strict TypeScript, build boundaries, environment validation, lint and lockfile. Separate client-safe contracts from server and DB imports.
2. Create shared Zod definitions for money, profile, IDs, status, tools, error and stream events. Generate reviewable schemas for exactly eight tools and the literal evaluator response.
3. Add independent fixture readers, controlled test clock, seeded IDs, isolated test DB guard, log redaction fixtures and test script registry. Keep raw dataset README separate from future project README.
4. Create local verification pipeline. Pin tested Node version. Document clean install and supported shells. Prohibit secrets and production DB URLs in tests.

**Files and invariant.** package.json, package-lock.json, tsconfig.base.json, .gitignore, .env.example, apps/web, apps/server, packages/contracts, tests/support, evals/oracles. Shared contracts carry no business authorization decisions.

**Verification.** Run npm ci, npm run typecheck, npm run lint, npm run build and npm run test:contracts. Unit-test decimal conversion and schema bounds. Integrate JSON-schema round trips in client and server. Reject extra ownership fields, malformed IDs, invalid enums and unsafe DB targets. Manually inspect client bundle and clean workspace reproduction.

**Exit.** Clean build, no type errors or secrets, eight contract snapshots and 40 unique fixture IDs matching expected groups. Save version and schema diff. Fix dependency drift or serialization discrepancies at source and rebuild before Phase 2 review.

## Phase 2 — Database and ingestion

**Goal and scope.** M1/M2/M3/M5 storage foundation. Requires accepted contracts and isolated PostgreSQL.

1. Translate [database design](DATABASE_DESIGN.md) to versioned Drizzle and SQL migrations. Create parents before children, composite ownership FKs, partial uniqueness and immutable order references.
2. Implement bounded pool and transaction helpers, database-time abstraction for test runs, stable lock order, request receipts, durable turn and quota tables.
3. Validate checksums, JSON/CSV parity and IDs. Stage and import parents then dishes in one transaction. Preserve spice zero, empty allergen arrays, duplicate names and raw descriptions. Keep intents out of runtime search.
4. Verify repeat seed, rejected drift, failed migration recovery and restoration to a disposable DB. Inspect indexes and query plans.

**Files and invariant.** packages/db/{schema,migrations,pool,transactions,seed}, tests/fixtures/catalogue. No runtime schema migration, fixture mutation or cross-owner reference.

**Verification.** npm run db:migrate, npm run db:seed twice, npm run test:db. Unit-test booleans, hours and rupee conversion. Integrate empty DB and upgrade paths. Reject invalid FK, second active cart, duplicate LIVE quote, wrong-owner prior quote and partial seed. Manually compare counts and inspect connection release after errors.

**Exit.** T2 import passes with 120 restaurants, 3,000 dishes, 25 per parent, zero orphans and unchanged second run. Save schema, hash manifest, counts, rollback and connection evidence. Roll back a rejected import and investigate differences before advancing.

## Phase 3 — Authentication, profiles and evaluator contract

**Goal and scope.** M1, required token endpoint and M3 subject resolution. Requires accepted DB schema.

1. Implement Argon2id signup, login, session rotation, secure cookies, CSRF and logout. Separate WEB and MCP grants, expiry, audience, revocation and parent checks.
2. Implement profile read and versioned update for diet, address, pin, city, allergens and budget. Change revision and void pending confirmations under lock. Implement explicit end-of-shopping-session action with deliberate confirmation.
3. Implement public POST /api/eval/token exactly per [API specification](API_SPECIFICATION.md). Each valid call creates a fresh user and bearer atomically, returning only {"token":"..."}. No login or address requirement. Preserve unknown allergens as blocking data.
4. Add shared auth middleware, scoped grant issuance, persistent rate limits and basic health routes. Test against Phase 1 transport harness before Phase 7 integration.

**Files and invariant.** apps/server/auth/{credentials,grants,middleware,limits}, profiles, routes/eval-token, routes/health. Derive owner solely from credential.

**Verification.** npm run test:auth and npm run test:token. Unit-test alias normalization, expiry boundaries and profile validation. Integrate identical requests, four diet values, revocation across processes and rollback on issuance failure. Reject wrong audiences, forged IDs, cross-site writes, stale revisions and invalid payloads. Manually inspect cookie flags, token-only response and scrubbed logs.

**Exit.** T1 and test-profile matrix prove distinct owners, immediate bearer resolution, denial after logout or expiry and no secret disclosure. Record HTTP transcripts and DB assertions. Fix any authorization leak before proceeding and rerun the full two-user matrix.

## Phase 4 — Catalogue, eligibility and ETA

**Goal and scope.** M2 and M5. Requires real profile identities and verified catalogue.

1. Build pure eligibility predicates for diet sets, Jain status, allergens, opening windows, city and availability. Fail closed for unresolved safety metadata.
2. Implement Haversine, 20 km/h travel rounded up, maximum line prep, IST overnight schedules and centroid fallback. Separate live clock from isolated fixture time.
3. Query eligible candidates using same-dish filter intersection. Apply price per unit, quantity-aware projected totals, ETA and minimum spice. Implement new/append projections through an explicit basket-input interface, initially tested with fixture baskets.
4. Expose search and menu REST adapters. Return deterministic rank, effective availability, sanitized summaries and reason codes. Omit hostile descriptions from planner data.

**Files and invariant.** apps/server/commerce/{catalogue,eligibility,eta,hours,projection}, routes/restaurants. No model decides eligibility. Reads never alter restrictions.

**Verification.** npm run test:catalogue. Unit-test zero distance, known distance, overnight boundaries and all diet/allergen combinations. Integrate R001/D0001 and #1 using controlled 19:00 IST. Reject cross-city ordering eligibility, unknown data and combined filters split across dishes. Manually inspect representative menus and all eight hostile rows.

**Exit.** T2 and applicable T6/T7 checks, four #1 matches before restaurant grouping under the documented assumptions, no unsafe recommendation. Save expected-versus-actual IDs and timing arithmetic. Resolve failures against independent fixtures without redefining the oracle.

## Phase 5 — Cart, restrictions and pricing

**Goal and scope.** M2/M4/M5. Requires catalogue predicates, transaction helpers and confirmed profile workflow.

1. Serialize active cart creation on profile. Implement view and projected live totals in paise, zero fees and taxes. Connect actual cart inputs to append search.
2. Implement validated restriction envelope and transaction A, persist stronger policy, blocked state and quote invalidation even when item processing later fails. Never silently reset restrictions.
3. Implement transaction B for add, set, remove, swap and explicit restaurant replacement. Check versions, quantity and current availability. Use keyed receipts and reprice warnings.
4. Expose REST edits and independent restrict action via shared contracts. Re-read on conflict. Keep stale or unsafe lines removable without authorizing checkout.

**Files and invariant.** apps/server/commerce/{cart,policy,pricing,receipts}, routes/cart. One ACTIVE cart, one restaurant and strictest cap. Never trust prices or override eligibility via flags.

**Verification.** npm run test:cart and npm run test:policy. Unit-test strict versus inclusive amounts, duplicate quantities, overflow and invalid aliases. Integrate concurrent tabs, failed swap, stale versions and interruption between A and B. Attack mixed ownership, same key with changed payload, forged totals and incompatible policy after failed edit. Manually compare cart and search projections for two portions.

**Exit.** T6 cart matrix, exactly one mutation per key and proof a failed item edit retains new restrictions. Save row diffs and concurrent traces. Repair lock order or policy split on failure and rerun concurrency and profile regressions.

## Phase 6 — Preview, checkout and lifecycle

**Goal and scope.** M2/M3/M4/M5. Requires accepted cart and idempotency semantics.

1. Recheck all live dependencies under lock and issue a five-minute, digest-verified, user-bound FINAL quote. Snapshot amounts, versions, destination, lines and constraints. Supersede earlier LIVE quotes.
2. Validate stage and consent, use one normal approval and require a second distinct event above 200,000 paise. EXTRA inherits deadline. No approval bypasses policy.
3. Commit consumption, immutable order, items, initial history, cart closure and keyed receipt atomically. Prepare envelope persistence and recovery interface for Genie.
4. Implement deterministic deadline reconciliation per [API lifecycle](API_SPECIFICATION.md). Under order lock advance all due edges at +15/+45/+90/+150 seconds from placement. Reconcile before cancellation. Commit history on late denial. Provide owner-scoped replay and bounded stream source.

**Files and invariant.** apps/server/commerce/{preview,checkout,orders,reconcile,history}, routes/orders, auth/quote-envelope. No background worker, in-memory approval dependency or duplicate purchase.

**Verification.** npm run test:checkout and npm run test:lifecycle. Unit-test ₹1,999.99, ₹2,000, ₹2,000.01 and exact expiry. Integrate simultaneous placement, lost response, new invocation after +150s and cancellation at +44.999s versus +45s. Reject foreign, reused, superseded, repriced and tampered confirmations and forged EXTRA. Manually inspect snapshot and timestamp sequence.

**Exit.** T3/T5/T6 with exactly one order per accepted cart, five ordered history states on full delivery and no changes past terminal state. Preserve race transcripts and denied-action evidence. On anomalies stop release, reproduce under lock contention and retest both cancellation outcomes.

## Phase 7 — Remote MCP and external integration

**Goal and scope.** M3, hidden-test path and M1/M2/M5 parity. Requires working Commerce and verified transport matrix.

1. Register the [eight exact schemas](MCP_TOOL_SPECIFICATION.md) once as immutable definitions. Create isolated transport and request bindings. Map typed input to Commerce commands and validate structured output and text fallback.
2. Apply authentication, Origin and version checks before dispatch. Confirm /mcp precedence over SPA, preserve negotiation headers and close transports after completion.
3. Use actual minted profiles and service endpoints for two-user tests. Compare REST and MCP carts, orders, policies and error semantics. Confirm inference is never called.
4. First verify both clients over local HTTP. Move public HTTPS tests to H. Run 15-task rehearsal with real order and separate cancellation. Require authorized staging deployment.

**Files and invariant.** apps/server/mcp/{registry,transport,tools,errors}, selected function entry, tests/mcp and routing configuration. No ninth tool, unscoped client registry or separate commerce implementation.

**Verification.** npm run test:mcp, npm run test:mcp:remote and npm run inspect:mcp. Unit-test schema discovery and mappings. Integrate complete purchase and invalidation from another client. Reject missing bearer, malformed arguments, hostile labels, protocol mismatch and crossed identities. Manually capture Inspector tool list, quote, placement and tracking with secrets removed.

**Exit.** T4 plus network T1/T5/T6/T7/T11. Exactly eight tools, all callable with correct schemas, no unauthenticated state and local transcript. Public proof is required at H. If transport fails compare raw SDK and proxy behavior, retest compatibility before advancing.

## Mandatory hosted checkpoint H

Phase 1 status is **ACCEPTED FOR LOCAL IMPLEMENTATION — HOSTED VERIFICATION PENDING** by explicit owner decision. This overrides the earlier rule that missing hosted evidence blocks local development. It grants Phase 1B only. Each later phase still requires independent review and explicit authorization.

Open H after the Phase 7 core MCP server is locally verified. Local Phases 8 and 9 may proceed on their own approved gates. Close H before final hosted evaluations in Phase 10 or any release. Obtain separate approval before provisioning or deploying. No billing, paid fallback or public repository without unlock evidence and authorization.

- Verify Neon Free plan, region and limits, scoped TLS access, pooling, transactions, restart and persisted recovery.
- Verify personal/non-commercial Vercel Hobby eligibility and allowances. Test a separately authorized deployment for SPA/API precedence, evaluator token and public /mcp.
- From an external network test both clients, authentication and revocation, isolation, all eight tools, streaming, nested calls, cancellation, timeouts, connection recovery and cold/warm behavior.
- Require a reviewed evidence report with deployment identity, quotas, redacted transcripts and failure/recovery results. Until then DB06–07 and V03–05 are DEFERRED, never passed. Failed H blocks hosted evaluation and release.

## Phase 8 — Genie and inference integration

**Goal and scope.** M4/M5. Requires Phase 7 local tool parity and free provider proof.

1. Implement per-turn claim, lease, fence, subject, focus, pending quote and receipt recovery. Persist new restrictions before selection. Fetch current cart using official MCP client.
2. Implement Groq Free and loopback Ollama adapters, bounded proposal schema, shared quota reservations and deterministic dispatch. Exclude model-controlled credentials, destinations and approvals.
3. Implement intent resolution, one focused clarification, quantity, remove, lower-spice swap, unavailable item and changed budget behavior. Prepare preference interface with safe empty-history response.
4. Automatically preview clear order intent, seal pending secret and render safe quote event. Require matching subsequent explicit approval event and separate EXTRA when required. Stream typed turn events. Recover across invocations.

**Files and invariant.** apps/server/agent/{controller,turns,providers,proposals,quota,mcp-client,events}, routes/chat. All commerce operations cross MCP. History never substitutes for persisted cart.

**Verification.** npm run test:agent, npm run test:providers and npm run test:turns. Unit-test negation, ambiguous focus and approval classification. Integrate real SDK with deterministic proposals and separate small live-provider smoke. Attack poisoned tool text, fabricated yes, reused display, duplicate turn, interrupted writes, stale fences and provider 429. Manually follow a multi-turn order on two app instances.

**Exit.** T8 controller subset and T11 quota/recovery. No purchase before display and fresh approval, one focused question when ambiguous, safe degraded mode with direct MCP still working. Save redacted event ordering and usage. On unsafe proposals tighten controller validation and replay the full adversarial set.

## Phase 9 — Web experience and streaming

**Goal and scope.** M1/M4 and expected G1. Requires stable chat events and server identity.

1. Implement signup, login, profile and address/pin validation. Partition query cache by user and clear on logout.
2. Build responsive chat, incremental assistant output, sanitized tool trace, live cart and quantity/remove/swap controls using the same controller.
3. Render quote lines, destination summary, totals, deadline and explicit approval. Handle high-value challenge, disabled stale controls, interrupted turns, tabs and disconnects.
4. Add basic track and cancel views, manual refresh and accessibility. Wire Vite output and test deep links locally, repeating on authorized preview at H.

**Files and invariant.** apps/web/src/{auth,profile,chat,cart,quote,tracking,api}, tests/browser. No secret in client storage or traces. Server facts control prices and status.

**Verification.** npm run test:web, npm run test:browser and npm run build. Unit-test event reducers, accessibility labels and cache invalidation. Integrate browser-to-MCP-to-DB checkout and reconnect. Reject XSS, cross-user cache leakage, double clicks and stale approvals. Manually verify keyboard navigation, mobile drawer, slow stream, logout and second approval.

**Exit.** T8 browser cases and T11 UI route checks. Record screenshots and trace with visible calls, accurate cart parity and no secret leakage. Fix stream framing or state reconciliation and replay interrupted checkout before approval.

## Phase 10 — Mandatory evaluation and security

**Goal and scope.** M6 and regression of M1–M5. Requires accepted checkpoint H before final hosted evaluation and a usable deployed candidate, deterministic oracle, live free model entitlement for each reported hosted run and clean data isolation.

1. Freeze revision, seed hashes, model parameters, oracle groups, test clock and scope. Verify all 40 IDs. Keep hidden-test rehearsal separate.
2. Run deterministic suites and direct public MCP tests first. Inspect unauthorized attempts, hostile descriptions, unknown allergens, diet/price traps, idempotency and timeouts.
3. Run [quota-paced real cohorts](EVALUATION_PLAN.md) through actual chat, MCP and DB. Target 40 local, 25 hosted when available. Track incomplete cases, conditional triggers, latency, usage and actual incremental cost.
4. Recompute metrics independently from redacted records. Publish command and observed results in the project README. Preserve genuine failures, fixes and reruns with distinct run IDs.

**Files and invariant.** evals/{runner,oracles,metrics,report}, tests/adversarial, reports/evals, future project README.md. No synthetic success counts or silent exclusions.

**Verification.** npm run test:regression, npm run test:mcp:remote, npm run eval -- --provider ollama --ids 1-40, npm run eval -- --provider groq --ids 1-25 and npm run eval:report. Unit-test metric denominators and missing telemetry. Integrate report replay. Inject quota interruption and bad output, manually audit at least one record per outcome observed.

**Exit.** T1–T9 and mandatory T11 cases, at least 25 distinct supplied cases in one real cohort, all five metrics, zero unsafe committed effects and no unresolved mandatory correctness defect. Do not impose an invented scoring threshold. Resume quota-limited work after reset. Reproduce and fix failures before optional work.

## Phase 11 — Good-to-have features and selected bonus

**Goal and scope.** G2/G3 and approved bonus only after mandatory acceptance. Confirm G1 already works. Optional scope can be explicitly deferred.

1. Derive opt-in usuals from owned delivered snapshots, recheck eligibility, handle cold start and preference withdrawal.
2. Push bounded status history to chat, recover by sequence and reauthenticate each connection. Pause off-screen and stop after terminal status.
3. If approved, add Hinglish examples and negation handling first. Evaluate time-based suggestions separately. Voice, weather and shared orders require independent scope, free dependency and permission review.
4. Keep enhancements removable. Repeat critical ordering and remote regression tests with each enabled and disabled.

**Files and invariant.** apps/server/agent/preferences, routes/events, apps/web/src/tracking, evals/bonus. No auto-purchase, shared personal history or extra mandatory MCP tool.

**Verification.** npm run test:enhancements, npm run test:regression and npm run test:browser. Unit-test frequency ties and event deduplication. Integrate replay after disconnect. Attack preference leakage, revoked sessions and multilingual allergy negation. Manually demonstrate each claimed feature live.

**Exit.** T10/T11, no duplicate chat statuses or mandatory regression. Save feature-by-feature evidence or signed deferral. Disable failing extras and rerun baseline before release review.

## Phase 12 — Release, documentation and walkthrough

**Goal and scope.** All mandatory areas and engineering evidence. Requires accepted Phase 10, Phase 11 disposition, deployment authorization, verified unlock before public repository creation and data rights review.

1. Audit history, secrets and personal data. Record unlock source and dated creation evidence before presenting public GitHub URL. Exclude unlicensed data and provide checksum-verified acquisition instructions. Keep original dataset README untouched.
2. Rebuild cleanly with locked versions, separate environments and verified project configuration. Back up, migrate and seed through authorized release steps. Deploy verified revision to eligible Vercel Hobby using Neon Free. Verify protection and allowed origins.
3. Externally test SPA, API, token and MCP. Check quota headroom, health, stream, cold invocation, revocation, receipt replay and lifecycle. Exercise rollback on staging with compatible schema.
4. Publish accurate project README, ARCHITECTURE.md, setup, token examples, links, limitations and evidence. Rehearse confirmation rationale, clarification choice and a genuine failure/fix if observed. Never manufacture a failure narrative.

**Files and invariant.** Future project README.md, ARCHITECTURE.md, docs/{release,walkthrough}, deployment config and reports/phase-12.md. No credentials, paid monitoring or unauthorized publication.

**Verification.** npm ci, npm run verify, npm run build, npm run test:mcp:remote and npm run smoke:release. Unit-test release configuration guards. Integrate clean checkout and public SDK calls. Reject wrong environment, stale schema and accidentally protected public routes. Manually repeat from an unauthenticated browser and Inspector.

**Exit.** T1–T11 as applicable, reproducible evaluator path, public repository with post-unlock evidence, demo URLs, deployment ID, incident recovery notes and signed-off limitations. Roll back unsafe changes and rerun affected gates. Stop for final review, never infer release authorization from a test result.
