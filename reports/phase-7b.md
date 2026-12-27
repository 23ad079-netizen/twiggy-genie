# Phase 7B hosted verification

**PHASE 7B CORE HOSTED VERIFICATION PASSED — HOSTED CHECKPOINT H REMAINS OPEN**

The owner accepted the hosted core. Phase 7 and H await independent closure. [Local Phase 8](phase-8.md) proceeds under specific authorization. See the [H and T11 ledger](checkpoint-h.md) before any further hosted work. Earlier stop instructions below record historical checkpoints.


2026-12-26 UTC · Production replacement dpl_8SF2dKnC1ef9uZcpp1FG1Gk23eCk
Exactly one replacement, exit 0. Existing project link metadata copied without environment download, IDs matched. Approved PaI5H1 staging directory, 59/59 hashes, 263902 bytes, manifest A69CD5EB8C4435D9D3551B3A2D9E2F3F05BCF94247F618DCFDB0739C33719CC3. No unexpected files, env files or credential-pattern hits. Verified seven production-only entries, sensitive pool URL, deployment protection, reviewed install/build/output settings before and after. READY and assigned https://twiggy-genie-staging-five.vercel.app. Build iad1 at 09:51:32, locked npm ci 157 packages in 5 s, Vite 8.4.5 157 ms, build completed in 11 s. Function READY nodejs24.x sin1 30 s.
Hobby 09:51:11 and 09:52:22 rolling 30 days. CDN 838, origin 0.008206377 GB, fast data 0.015852063 GB, invocations 2, CPU 0.000177778 h, memory 0.000514844 GB-hours. At 09:53:20 CDN 842, fast data 0.015919957 GB, other counters unchanged, metering incomplete. Owner-refreshed Neon Free staging dashboard after routing checks, period since December 1, 2026. Compute ACTIVE, recently started, autoscaling 0.25–2 CU. Reported 0.36 CU-hours, 34.58 MB project storage, 1.22 MB history, 4.56 MB transfer and one branch. No displayed change from the earlier readings. Metering can lag. Connection counts unavailable. No cause of resume inferred. The subsequent independent reconciliation supersedes this initial snapshot.

GET path | HTTP | type | TTFB s | total s
---|---|---|---|---
/health/live | 200 | JSON live true | 0.679708 | 0.679758
/health/ready | 200 | JSON ready true | 1.265599 | 1.265675
/health/ready | 200 | JSON ready true | 0.574030 | 0.574088
/health/live?path=live | 400 | JSON UNEXPECTED_QUERY | 0.303543 | 0.307103
/api/cart | 401 | JSON INVALID_CREDENTIALS | 0.295271 | 0.295887
/mcp | 401 | JSON INVALID_CREDENTIALS | 0.493452 | 0.493520
/api/unknown | 404 | JSON NOT_FOUND | 0.314420 | 0.314499
/health/missing | 404 | JSON NOT_FOUND | 0.541234 | 0.541292
/mcp/missing | 404 | JSON NOT_FOUND | 0.306201 | 0.306274
/ | 200 | HTML | 0.449715 | 0.449763
/review/deep | 200 | HTML | 0.476952 | 0.477538

Both HTML pages matched the local production shell after newline normalization. JS HTTP 200, JavaScript MIME, 98370 bytes and SHA-256 equal to scanned local build. Nine invocation records all /api/index, sin1, durations 51 prewarmed then 703,12,10,11,11,6,7,7 ms hot. Readiness proves pooled database access through the enforced twiggy_runtime configuration, one seed, 120 restaurants, 3000 dishes and matching ordered migration digests against six bundled journal entries. No separate live current_user query or privilege retest. Original route behavior verified for these requests, no internal URL capture.

Additional read-only GETs on replacement. Invalid bearer /mcp 401 INVALID_CREDENTIALS TTFB 0.370736 s. Foreign Origin /api/cart 403 ORIGIN 0.311822 s. Wrong method /api/eval/token 404 NOT_FOUND 0.287557 s. All JSON. No POST or mint attempted yet.
09:55:04 UTC Hobby rolling snapshot CDN 854, origin 0.008210181 GB, fast data 0.016034704 GB, active CPU 0.000213889 h, invocations 11, provisioned memory 0.000980196 GB-hours. Account-wide delta since 09:51:11 +16 CDN, +3804 origin bytes, +182641 fast data bytes, +0.000036111 CPU hours, +9 invocations, +0.000465351 GB-hours. Delayed, not final attribution.

## Hosted authenticated checks · December 26, 2026 UTC

Owner read-only transaction and rollback confirmed the independent baseline. EVAL, WEB, purchases, approvals, cancelled, duplicate carts, receipts and idle transactions were all zero.

WEB signup 201 (699 ms), secure HttpOnly SameSite Strict cookie. Search 200 (357 ms) with quantity, name and veg filters. Scoped menu 200 for R001 (190 ms), R007 (165 ms) and R013 (156 ms). First two open, D0001 eligible, third closed. Duplicate quantity, malformed numeric encoding and path parameter each returned 400 INVALID_FILTER. Logout 204 then profile 401. One WEB identity.

10:00:01–10:00:51 public HTTPS smoke and rehearsal exited 0. Original remote.mjs with timing and sanitized status collection. Eighteen token-only successful mints. Official SDK checked eight schemas and annotations and both JSON 2026-07-28 and SSE 2025-11-25. Inspector tools/list and view_cart passed in both eras. No Inspector temp file remains. Smoke exercised all eight tools including placement, tracking, foreign denial and cancellation.

[15 hosted task records](phase-7b-hosted-rehearsal.json) all passed, 67 measured calls, 15431 ms summed task time excluding setup. Parent process measured 137 HTTP responses including discovery and mint, excluding Inspector subprocess traffic. Dietary, allergen, budget, quantity, restaurant, closed venue, eight untrusted descriptions, fabricated/stale/foreign confirmation, two distinct approvals at ₹2058, keyed replay, changed payload conflict and repeated cancellation passed. Replay tested an acknowledged placement, not an actual lost connection.

10:01:12 rolling Hobby snapshot CDN 870, origin 0.008243939 GB, fast 0.016091021 GB, active CPU 0.000236111 h, 14 invocations and 0.001036516 GB-hours. Delayed figures.

## Reconciliation and WEB security

Independent owner post-rehearsal counts in baseline order 18 / 1 / 7 / 8 / 2 / 0 / 3 / 0. The WEB identity came from the filter verification. Expected three receipts are the smoke add_to_cart and place_order keys and task 14 placement key. Its replay and changed payload used that same key. Attribution by request sequence and count, not an export of keys. Neon Free ACTIVE, unchanged reported 0.36 CU-hours, 34.58 MB storage, 1.22 MB history and 4.56 MB transfer. Owner monitoring showed approximately two pooler clients, one active server returning to zero, no visible deadlock and near 100% cache hits. Exact counts unavailable.

Two separate synthetic WEB sessions (Node HTTPS cookie clients) returned 201 each. HOST token 200, REST/SDK cart equality before and after edit, keyed edit replay, independent empty second cart and 409 INVALID_CONFIRMATION for foreign submission passed. Legacy view_cart returned HTTP 200 text/event-stream, client abort followed by fresh matching SDK and REST reads. Logout 204, profile and revoked bearer each 401, other session profile 200 then logout 204. No credentials exported.

10:06:10 UTC separate WEB session 201, menu 200, edit 200, preview 200 and keyed placement 200 PLACED. First SSE event sequence 1 PLACED at +202 ms. Explicit abort followed by async iterator return raised AbortError and terminated the client, losing the memory-only session. Reproduced on isolated Node 24.24.0 loopback. Iterator return alone closed cleanly. No retry or cancellation of this order. No prior-session reconnection claim.

10:08:38 Hobby totals CDN 1049, origin 0.008596663 GB, fast 0.016616965 GB, CPU 0.001305556 hours, invocations 206, memory 0.02504704 GB-hours. 202 runtime records info only, no matches for scanned credential patterns. Of 192 invocations since 09:59, two POST /mcp records were 200 with general code at 20011 and 20012 ms. No 30 s invocation seen. Cause and server disposal unconfirmed. Client results cannot certify backend transport closure. No same-origin server agent invocation available in this build.

## Post-WEB reconciliation and additional authorized orders

Independent owner counts 18 / 4 / 8 / 9 / 2 / 0 / 5 / 0. Three extra WEB users account for two security identities and one initial streaming identity. One purchase and approval correspond to the first WEB placement. CART_EDIT 2 = smoke and cross-interface edit. PLACE_ORDER 3 = smoke, task 14 and initial WEB placement. Five receipts match despite replays. ACCEPTED 1 with two events, CANCELLED 2 with four events and both deadlines null, PLACED 5 with five events. Eleven events total. This intermediate snapshot was not terminal proof. Latest Neon counters at that point still unchanged.

Owner authorized one fresh lifecycle order and the planned cancellation order. One new session, two positive R001 availability checks, two distinct keyed placements. Start 10:09:27.943 UTC, first SSE PLACED sequence 1 at +184 ms. Iterator return closed client. Last-Event-ID 1 resumed sequence 2 ACCEPTED at +15931 ms. The second order cancelled successfully with immediate GET confirming CANCELLED. Last-Event-ID 2 yielded PREPARING sequence 3 at +45001 ms. Cancellation on that order returned 409 TOO_LATE. Owner runtime snapshot 10:10:44.228177 UTC during client wait showed zero idle-in-transaction and zero active connections. This is a point observation after the third event, not an in-stream server transaction trace.

Vercel showed the first event response continuing ~14.86 seconds despite immediate client close. Server abort propagation cannot be assumed. The two general MCP records started at 10:00:16 and 10:00:18 UTC with TTFB 24 and 13 ms. Neither was classified as a platform timeout.

## Final independent reconciliation · December 26, 2026

| Owner read-only snapshot | EVAL | WEB | Orders | Approvals | Cancelled | Duplicate carts | Receipts | Idle transactions |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Before writes | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| After rehearsal | 18 | 1 | 7 | 8 | 2 | 0 | 3 | 0 |
| After security and interrupted client | 18 | 4 | 8 | 9 | 2 | 0 | 5 | 0 |
| Final | 18 | 5 | 10 | 11 | 3 | 0 | 7 | 0 |

- The smoke pair, foreign control and 15 task profiles account for 18 evaluators. The WEB filter user, two security users, interrupted client and fresh lifecycle session account for five WEB identities.
- One smoke order and six distinct rehearsal purchases (tasks 1, 2, 6, 13, 14 and 15), one interrupted-client purchase and two separately authorized WEB orders sum to ten. The ₹2,058 two-stage checkout accounts for the eleventh approval. Cancellations were smoke, task 15 and the separate WEB cancellation.
- CART_EDIT 2 and PLACE_ORDER 5 match two keyed edits, smoke placement, task 14 placement and three WEB placements. Unkeyed operations do not require receipts. The same-key replays produced no extra purchases or receipts. Attribution is by observed sequence and aggregate deltas, without exporting IDs.

### Lifecycle PASS for the fresh session

Last-Event-ID 3 replayed only 4 OUT_FOR_DELIVERY and 5 DELIVERED at +152686 ms. Fresh GET at +152 s and a subsequent GET agreed. The persisted history had exact offsets 0, 15, 45, 90 and 150 seconds. Client logout 204. All five order stream requests across both clients returned HTTP 200 with five distinct Vercel invocation IDs. These do not prove five isolated machines.

| State | Orders | Verified sequence per order | Null deadlines | Events |
|---|---:|---|---:|---:|
| PLACED | 5 | 1 PLACED | 0 | 5 |
| ACCEPTED | 1 | 1 PLACED → 2 ACCEPTED | 0 | 2 |
| CANCELLED | 3 | 1 PLACED → 2 CANCELLED | 3 | 6 |
| DELIVERED | 1 | 1 PLACED → 2 ACCEPTED → 3 PREPARING → 4 OUT_FOR_DELIVERY → 5 DELIVERED | 1 | 5 |

Ten orders and 18 contiguous events. The six historical rows retain deadlines as expected under [request-driven progression](../apps/server/src/commerce/orders.ts). A tracking, cancellation or stream read locks its order and appends missing due states at scheduled times. Aggregate SQL does not run that handler. The unchanged five PLACED and one ACCEPTED rows therefore do not establish a stalled worker. The initial interrupted session's order remains counted. Aggregate data cannot identify its exact row. No catch-up reads or repairs were performed on those six.

### Final resource and security observations

Owner reported Neon Free ACTIVE, usage window since December 1, 0.36 CU-hours, 34.58 MB project, 1.22 MB history, 4.56 MB transfer, one branch and 0.25–2 CU autoscaling. These displayed totals were unchanged. Delayed readings cannot establish zero consumption.

Hobby rolling 30-day account readings from 09:51:11 to 10:15 UTC including replacement and verification. CDN 838 → 1068 (+230), invocations 2 → 225 (+223), origin 0.008206377 → 0.008615969 GB (+409592 bytes), fast transfer 0.015852063 → 0.016654576 GB (+802513 bytes), CPU 0.000177778 → 0.001386111 h (+4.35 s), provisioned memory 0.000514844 → 0.041054436 GB-hours (+0.040539592). Within measured review caps. These are account observations subject to lag. No final dashboard-only build or storage counter observed. No paid resource enabled.

221 runtime records scanned, info level only, no selected credential-pattern hits. No Inspector temporary file remained. Public bundle hash matched the scanned build. Only sanitized evidence retained. No universal claim about unobserved logs or response bodies.

### Open acceptance gates

1. Two of 211 invocation records sampled since 09:59 were HTTP 200 POST /mcp with platform errorCode general at 20011 and 20012 ms. Peak 20012 ms, no platform timeout or 30-second overrun observed. Cause unresolved. The 20 s application deadline is a possible factor, not a diagnosis. Client abort and successful follow-up reads passed. Server-side abort propagation and transport disposal lack independent confirmation. An order stream continued for about 15 s after the first client disconnected. The zero idle samples were outside the live server wait. No continuous transaction or background query trace was available.
2. The deployed MCP adapter calls an in-process SDK handler. No server-side Genie-to-same-origin HTTP client exists in this build. External SDK, Inspector and REST parity do not exercise the nested path.
3. Task 14 verified keyed replay and conflict, not a network cut after commit. No induced host timeout, forced cold-instance quote transfer, isolated-instance revocation guarantee or controlled quota/fault injection. Two isolated cookie clients were used instead of interactive browser profiles. T11 remains partial. No new test orders or deployment authorized.

Preserve current records. For a future authorized diagnostic change, capture only per-request abort, deadline and close outcomes and verify a bounded nested read. Local Phase 8 subsequently authorized. Deployment requires separate approval.

## Historical first deployment and local correction

**Blocked at Gate B on the first status check.** Previous Neon acceptance and Vercel deployment READY remain valid.

2026-12-26 UTC. Production deployment dpl_529afsneyTCRuACDZeaPzNkUqsJT. Section 15 B failed. No deployment changes.

Pre-batch resources
Owner dashboard, Neon Free Singapore production, since Dec 1. 0.36 CU-hours, project 34.58 MB, history 1.22 MB, transfer 4.56 MB, object storage 0 kB, one branch, 0.25–2 CU, six-hour retention. Suspended three hours, no last-hour data or displayed connections/limit. Prior allowances 100 CU-hours, 1 GB and ten branches. Organization 0.36 CU-hours and 0.07 GB across two projects. Inactive usage can lag an hour. No post-stop Neon reading or connection measurement. No evidence of resume.
Personal Hobby rolling 30 days at 09:30 UTC. CLI CDN 836/1000000, origin 0.008205441/10 GB, fast data 0.015849255/100 GB, invocations 0/1000000, memory 0/360 GB-hours, CPU 0/4 hours. Owner dashboard duration 0/100 GB-hours, CDN CPU 0/1 hour, build time 1 min/100 h, build CPU 20 min, billable build minutes 0 s, deployment and Functions storage each 0 B/10 GB.

Hosted requests
GET /health/live with no query expected 200. Actual 400 application/json charset=utf-8, 150 bytes. TTFB 1.882336 s, total 1.882451 s. Stopped sequence immediately.
One read-only diagnostic GET of the same URL at 09:38:21 returned 400 JSON UNEXPECTED_QUERY, cache MISS. No timing captured for this diagnostic. Platform invocation records show two 400s, route /api/index, edge bom1, function sin1, cold 843 ms and prewarmed 62 ms. These are function durations. HTTPS and region observed. Liveness failed.
Usage at 09:38:36 unchanged. At 09:39:28 CDN 838 (+2), origin 0.008206377 GB (+936 bytes), fast data 0.015852063 GB (+2808 bytes). Metered invocations, CPU and memory still displayed zero despite two observed invocations. Final billing deltas unavailable. No further public traffic. No remote orders, tokens or aggregate queries initiated by this batch.

## Diagnosis and next correction

The query-free client request reached the production function. The UNEXPECTED_QUERY branch in [Express](../apps/server/src/app.ts#L84) requires a question mark on originalUrl. It runs before the liveness handler and any database operation on this path. [Deployment routing](../vercel.json) captures /health/:path* but sends it to /api/index without consuming the named capture. [Vercel rewrite compiler](https://github.com/vercel/vercel/blob/main/packages/routing-utils/src/superstatic.ts#L545-L564) forwards unused named captures as query parameters. This explains the conflict. The exact internal query string was not logged. Similar wildcard API and MCP routes are at risk, untested.

## Local correction and regression results

Local routing correction after hosted 400 · no replacement deployed

Only vercel.json changed in the 59-file payload. Exact /api, /health and /mcp roots precede SPA fallback alongside unnamed /(.*) descendants. No request mutation, header trust, query stripping, stream changes, migrations, grants, catalogue, dependency or credential changes. The old /mcp exact match had no capture. Descendant REST, health and MCP patterns shared the named capture risk. Only liveness failed in hosted evidence.

Test-only tests/mcp/integration.mjs models filesystem precedence, anchored service matching and original URL handoff. Old /health/live?path=live returns 400 UNEXPECTED_QUERY. Clean health live/ready return 200 JSON. Unknown service descendants return 404 JSON. Cart and MCP unauthenticated return 401. GET evaluator mint 404 and POST 200 token-only. WEB filters, nested R001 menu, duplicate quantity, malformed numeric encoding and unexpected path parameter assertions passed. Built JS and SPA root/deep link verified. No actual edge compiler or hosted path preservation was tested locally.

Node 24.24.0. npm run build PASS four workspaces, Vite 8.4.5 and two-file bundle scan. npm run typecheck PASS. npm run lint PASS 73 files, 22 informational diagnostics and boundary checks passed. test:catalogue PASS 27 unit tests and DB integration. test:auth PASS 13. test:token PASS 14. test:mcp PASS SDK modern 2026-07-28 JSON, legacy 2025-11-25 SSE, eight tools, REST parity, cross-owner isolation, 15 local tasks, one aborted request, 229/229 transports disposed and zero lifecycle failures.

Transient local startup refusal resolved by running loopback cluster and tests in one session. Corrected intermediate test syntax, renamed shadowing TLS options variable ownerOptions to preserve the owner lookup, corrected new test assumptions about nested restaurant results and menu filters. Disposable DBs removed and local cluster stopped.

New unlinked stage .twiggy/twiggy-review-PaI5H1. 59/59 SHA-256 matches, 263902 bytes, existing secret scan passed. Inventory SHA-256 A69CD5EB8C4435D9D3551B3A2D9E2F3F05BCF94247F618DCFDB0739C33719CC3. Previous linked copy retained unchanged.

The [Vercel compiler](https://github.com/vercel/vercel/blob/main/packages/routing-utils/src/superstatic.ts#L295-L313) classifies numeric captures as unnamed and [skips them during query synthesis](https://github.com/vercel/vercel/blob/main/packages/routing-utils/src/superstatic.ts#L545-L562). Local requests exercised Express with the original path and method. Neither the precise original internal URL nor the replacement runtime path has been observed on the hosted platform. The unchanged Node adapter forwards req and res directly. Separate approval required before replacement.

