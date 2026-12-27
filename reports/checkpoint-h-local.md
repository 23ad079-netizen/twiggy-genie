# Checkpoint H | local diagnostic execution | 27 December 2026

Local assertions passed. H remains OPEN. No calls to hosted services. No preview, production rollout or live model test. The historical [proposal](checkpoint-h-design.md) and [hosted record](checkpoint-h-hosted.md) remain separate.

## Scope and reproducibility

Node 24.24.0, dedicated PostgreSQL at 127.0.0.1 port 55439, installed workspaces and pinned MCP SDK. Use the existing build, start the dedicated cluster with node scripts/database.mjs start, run node tests/checkpoint-h/run.mjs, then stop the dedicated cluster with node scripts/database.mjs stop in a finally block. Only start and stop an otherwise idle dedicated test cluster. Optional arguments failures and focus run the corresponding subsets alone. Full order suite needs the synthetic breakfast fixture to be naturally open between 06:00 and 14:00 IST. The real clock, catalogue and availability code were unchanged. No original restaurant rows were loaded. Synthetic R999 and D9999 use recognized display vocabulary and a price of INR 350.

The six files in tests/checkpoint-h are run.mjs (target checks, random DB and role, migrations, observer and cleanup), fixtures.mjs (private IPC, process identities, restricted transactions and loopback servers), recovery.mjs (SDK, quote and approvals), stream.mjs (actual timed lifecycle), transport.mjs (disconnect, deadline and grant) and quota.mjs (reservations and provider adapter). No test entry in upload inventory. Workers receive a minimal environment, shared ephemeral key and dedicated cluster connection inputs over IPC. SQL uses the existing local SET LOCAL ROLE pattern. The observer manages only generated fixtures. Synthetic inherited DATABASE_URL, GROQ_API_KEY and QUOTE_KEY each rejected before connecting. No production instrumentation. No new package.

## Actual measurements

Every listed scenario passed its local assertions and an independent query found zero idle-in-transaction sessions in the fixture DB after each scenario. Timings include assertion work. Three successful executions supply the evidence. The final focused subsets were measured separately from the original combined run.

| Combined run, 193064 ms including cleanup | ms | Evidence |
|---|---:|---|
| Empty cart and nested SDK |428| Four same-origin MCP response IDs matched the outer turn and server close records. Exact new message, no planner call, no quote or purchase on review and confirm. |
| Populated cart and encrypted preview |243| One item, normal cart reply and one nonempty encrypted envelope. |
| Cold recovery and downstream receipt loss |1179| Process 12752 stopped after review. Fresh 15012 accepted displayed approval with shared key. Relay observed upstream completion and independently checked 1 purchase, 1 approval, 1 placement receipt before closing the downstream socket. Process 14176 recovered the same order using the original turn. All three counts unchanged. Cancellation succeeded. |
| High value |397| INR 2100. First approval issued a different EXTRA display ID with purchase count still 1. Second explicit approval on the other worker completed purchase 2. Three approval events, two PLACED receipts and one EXTRA_REQUIRED receipt. |
| Restricted cart |236| One blocker after budget restriction. Existing warning retained, review yielded no quote, no additional planner call. |
| Interrupt SSE |421| First event ID 1, zero leased clients and zero idle transactions during wait. Reader cancelled, one server close observed. |
| Cross-process replay |149474| Nine alternating reads using Last-Event-ID. Contiguous PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY, DELIVERED. Cursor 5 replay empty. Seven stored events across two orders and two null terminal deadlines. |

Final workers peaked at two pool clients each and disposed 34 and 10 MCP transports. Original worker replaced before checkout. No evidence of a crash between server commit and serialization. The one-use authenticated loopback relay models downstream response loss only. The initial browser never saw this test receipt because the downstream client was a Node fetch consumer. A separate browser recovery gate remains.

| Focused failure run, 41745 ms including cleanup | ms | Evidence |
|---|---:|---|
| Cross-worker HOST grant |78| Issued on 19348, authenticated GET on 22292 reached method rejection 405. Authenticated POSTs reached the barrier. |
| Premature disconnect |36| With second acquisition held, two named disconnect listeners and one deadline were active. Client AbortError, server abort incremented once, response_close then disposed, no finish. |
| Deadline |20216| Same barrier without client abort. deadline, response_close, disposed. One application deadline. Both cases ended with zero tracked disconnect listeners, MCP timers, leased clients, queues, active transports and disposal failures. |
| Revocation |75| Parent logout 204 on A then bearer denied 401 on B. |
| Minute requests |93| 8 events, 8 units. A won. |
| Minute tokens |82| 2 events, 6400 units. B won. |
| Daily requests |104| 80 events, 80 units. B won. |
| Daily tokens |198| 31 events, 160000 units. A won. |
| Stub 404 |290| MODEL_UNAVAILABLE |
| Stub 503 |104| MODEL_UNAVAILABLE |
| Stub timeout |18388| Real adapter deadline, TimeoutError |
| Stub 429 |78| MODEL_LIMIT, persisted 90-second cooldown, second attempt rejected before send |

Each contention case observed both workers queued on the advisory lock before release. One winner and one MODEL_LIMIT refusal. Minute and day counters each gained one reservation. Each provider case made one injected send, zero live calls, unchanged purchase count, REST 200 and equal nested MCP cart. Peak pool clients 1 and 2. Disposed transports 0 and 14. Counters measure application cleanup, not platform proxy internals or every Node listener.

## UX changes and browser evidence

Only apps/server/src/agent/controller.ts and apps/web/src/App.jsx differ from the approved upload among the 71 candidate paths. Empty-only response is "Your cart is empty. What would you like to find?" Policy blocks and other reasons retain the warning. The UI hides the EMPTY_CART code, focuses the composer before suggestions disappear and moves focus to Back then Cart at mobile width.

tests/browser/run.mjs and tests/browser/scenario.js add a focused Chrome path using the real clock and a disposable profile. Workers 4152 and 252. In 2226 ms, three Enter actions verified suggestion to composer, 375 px Cart to Back, Back to Cart. No raw sentinel, no review button, zero planner calls, four nested HTTP requests, zero idle transactions. Sign-out completed. Peak 0 and 2 pool clients and 0 and 3 disposed SDK transports. Total 5027 ms including cleanup. No screen-reader audio or hosted focus claim.

Early harness failures were corrected by joining streamed text fragments, using a recognized fixture label, counting the EXTRA_REQUIRED receipt and dispatching the Chrome Enter character. No production rules changed. Disposable DB and role cleanup completed and cluster stopped. Existing web, turn and provider suites passed 10/10. Typecheck, four workspace builds, four-file bundle scan, formatting of ten affected files, lint and boundaries passed. Lint emitted 97 informational suggestions.

## Packaging diagnosis

The staged server and DB projects explicitly require node types. The lock pins @types/node 24.19.5 as a root development dependency. Local resolution traced to root node_modules/@types/node/index.d.ts. Using the installed compiler with --noEmit -p on each preserved project and --typeRoots pointed at the absent staged node_modules/@types reproduced TS2688 once per project. Changing only --typeRoots to the installed root node_modules/@types made both exit 0. The local causal condition is missing visible type definitions. The prior hosted logs show two diagnostics during function packaging after the successful workspace build. They do not prove whether pruning, isolation or another resolution setting caused the missing visibility. Obtain the actual packaging resolution trace or dependency inventory before prescribing a fix. No dependency or production configuration change.

## Minimal next review

Retain the deployed build and rollback. All 71 staged paths verified, 335817 bytes, inventory 918AC0698F7399D0D41DBF97A4F6D67CFC3797CDC668049433060EAC46BB5949. No harness deployment. Current global allowance remains 178 after 86 prior charges and 36 reserved static units. Group balances 4 health, 10 transport, 12 nested, 36 cross-instance, 15 provider, 42 browser and checkout, 50 streaming. Shared requests count once globally. These group balances sum to 169, leaving 9 unavailable for independent work without reallocation.

1. Before any new hosted work obtain separate authorization. Check alias, free usage, independent aggregate and active grants, actual venue and menu eligibility and worst-case request budget. Last known row 18|9|10|11|3|0|7|0 and zero active child grants is historical. Count assets and nested calls. No live inference.
2. Prefer existing production for ordinary deterministic HTTP and SSE checks. Reserve up to 4 health, 12 nested, 36 recovery, 42 browser and 50 streaming within existing ceilings. Do not spend either order until a bounded client relay and exact-key reconciliation procedure are approved and both flows fit. Use one ordinary interrupted receipt with cancellation and one high-value double approval with delivery. Require before/after counts, no duplicate, reconnect cursor, terminal history, idle checks and logout. Stop on uncertainty. No third order.
3. Distinct process evidence needs a safe instance marker or verified platform metadata. Request separate review for passive correlation and any deployment of the two UX corrections. A replacement needs a new inventory. No production fault hooks. The remaining 10 transport and 15 provider units are ceilings for separately approved isolated testing only. No isolated target currently approved. A private target with synthetic DB, mock-only provider, forced stalls and no production access requires separate resource and preview approval. If startup, static or nested costs exceed caps, stop for reallocation. Isolated success cannot prove production disconnect propagation.
4. Keep T11 open for hosted fault handling, grant and quote isolation including invalid envelopes and unseen quotes, actual client interruption versus server interruption, cross-instance SSE, streaming transaction release, browser keyboard and assistive technology evidence, resource reconciliation and independent acceptance. No Phase 10 or release.
