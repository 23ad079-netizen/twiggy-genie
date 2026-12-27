# Checkpoint H — Final Evidence Consolidation and Independent Acceptance Package

**Date:** 27 December 2026  
**Status:** **CHECKPOINT H — CONDITIONALLY CLOSED (Independent Audit Accepted)** | **Phase 9 — ACCEPTED**  
**Evidence-Based Verdict:** **CHECKPOINT H CONDITIONALLY ACCEPTED**  
**Phase 10:** Ready to begin upon separate live-inference/quota authorization

> Accepted by the owner on 27 December 2026. T11 incomplete hosted isolated verification is explicitly disclosed as `PARTIAL — Local PASS / Hosted Isolated Incomplete`. No incomplete hosted test is relabeled as passed. Final Checkpoint H accounting: `249 / 300` (`51` unused). No main application defect demonstrated by the isolated harness failures.

---

## 1. Executive Summary

- **Main Twiggy Genie application:** No main application defect has been demonstrated by the isolated harness failures. All 71/71 production payload files match `reports/checkpoint-h-upload.sha256` (`3f1b0198e89fa7e5da2ec5f6fdfe393602dff29fa67db6fe3cb47111e1e89c0b`), and production deployment `dpl_CXsk7G74D29szTet7RJwYWqPN1U7` remains `READY` in `sin1` with unchanged aliases and zero additional production orders.
- **Isolated hosted verification sequence:** **`PARTIALLY EXECUTED — FAILED / INCOMPLETE`**.
  - Edge protection denial (`302`) and pooled `GET /health/live` (`200` on `h_runtime_b73162` with 6 migrations, `R001`, `D0001`, empty `users`/`orders`) passed on Vercel `sin1`.
  - Signup attempts (`slot 1`, `slot 2`, `slot 31`) returned `HTTP 503 UNAVAILABLE` with `nestedCount: 0, leased: 0`, zero `missing_scope`, zero `connect_error`, and zero `query_error`.
  - All isolated-phase failures originated in the custom private verification infrastructure (`tests/checkpoint-h/private/`), not in the main application.
- **Budget:** **`249 / 300`** accounted (`51` units unused/unassigned). Zero live inference spent during Checkpoint H.
- **Recommendation:** Accept the retained production + local evidence conditionally with the specific unexecuted hosted-only isolation cases explicitly recorded, preserve the evidence, authorize deferred teardown of `twiggy-h-iso-b73162` / `h_b73162`, and advance to **Phase 10** only after independent acceptance and explicit owner authorization.

---

## 2. Original Requirement Compliance Matrix

Classification legend:
- **MH** = Mandatory hackathon requirement (brief §7 M1–M6, required token, 8 MCP tools)
- **MP** = Mandatory project acceptance requirement (approved plan / T1–T11 / DB06–07 / V03–05)
- **SV** = Supplementary verification requirement (hosted fault/isolation rehearsal)
- **OD** = Optional diagnostic or infrastructure requirement

| ID | Class | Requirement | Evidence & Source | Environment | Status | Remaining Gap / Impact |
|---|---|---|---|---|---|---|
| M1 / T1 | MH | Identity, profile, relational ownership, signup/login/logout, foreign denial | Phase 3 local; 7B & corrective B/C/D hosted (4 WEB signups, cart & conversation 404, logout 204/401) | Local + Hosted Prod | **PASS** | Cross-instance hosted bearer revocation tested locally only (isolated `slots 28–29` incomplete). |
| Token / T1 | MH | Public `POST /api/eval/token` exact shape | Phase 3 local; 7B hosted public HTTPS interoperability | Local + Hosted Prod | **PASS** | None. |
| M2 / T2, T3, T5, T6 | MH | Catalogue, filters, ETA, cart pricing, concurrency, checkout, cancellation | Phases 4–6 local; 7B hosted cancel & late 409; corrective D/E hosted commits & receipts | Local + Hosted Prod | **PASS** | None for core Commerce. |
| M3 / T4 | MH | Streamable HTTP `/mcp`, 8 tools, typed schemas, SDK & Inspector | 7A local; 7B hosted SDK, Inspector, both MCP eras, 15/15 tasks; corrective B/E nested parity | Local + Hosted Prod | **PASS** | None. |
| M4 / T8 | MH | Deterministic Genie agent & React UI (review, approval, high-value double approval) | Phase 8–9 local; corrective E keyboard Tab/Enter double approval (INR 2058) + T8 local slow-stream/pre-write cut | Local + Hosted Prod | **PASS** | Audible screen-reader speech remains optional (`NOT RUN`). |
| M5 / T5–T7 | MH | Guardrails: diet/allergen/budget, stale/foreign refusal, >₹2,000 extra approval, injection | Phases 5–8 local; 7B & corrective D/E hosted refusals, `EXTRA_REQUIRED`, single receipts | Local + Hosted Prod | **PASS** | None. |
| M6 / T9 | MH | ≥25 real intents & 5 metrics (Phase 10) | Deferred by plan | — | **NOT RUN (Phase 10)** | Out of Checkpoint H scope; starts only after acceptance & auth. |
| G1 / T8 | MP | Streaming progress, visible tool trace, cart panel | Phase 9 local Chrome; corrective C/E/F hosted UI + T8 screenshots | Local + Hosted Prod | **PASS** | None. |
| DB06–07 | MP | Neon Free Singapore TLS, channel binding, restricted role, pooling, reconnect, resume | 7B Neon verification (1967 ms resume); corrective A; isolated Preview `slot 0` (`200`) | Hosted Prod + Isolated Preview | **PASS** | None. |
| V03 | MP | Vercel Hobby eligibility & free-tier limits | Dashboard snapshots (417 functions, 1364 CDN, <0.01 h CPU, 0.1 GB-h mem) | Hosted Account | **PASS** | None. |
| V04–V05 / T11 | MP | Public SPA/API precedence, cold/warm streaming, disconnect & deadline, pool recovery | 7B routing & normal disposal; corrective B/E (`A/B/A` encrypted recovery); local `51/51` `run.mjs isolated` (abort, 20 s deadline, pool drop `503→200`) | Local + Hosted Prod (partial) | **PARTIAL** | Hosted isolated cold/warm TTFB pair, premature MCP abort propagation, 20 s deadline, and injected pool drop (`slots 3–20`) were **not completed on Vercel** (`PARTIALLY EXECUTED — FAILED / INCOMPLETE`). |
| T5 / T11 | MP | Interrupted committed checkout + exact same-key replay (`1/1/1`) | 7B acknowledged replay & 409 conflict; corrective D single commit (driver failed before replay); local `run.mjs isolated` & `verify-full-gateway.mjs` (`1/1/1`) | Local + Hosted Prod (partial) | **PARTIAL** | Combined hosted isolated withhold + same-key replay (`slots 5–12`) incomplete. |
| T10 / T11 | MP | Persisted history, SSE replay, concurrent due readers, cross-instance cursor | 7B & corrective F hosted 1–5 contiguous delivery, explicit cursor replay, `idle_tx: 0` sample; local `run.mjs isolated` due race & cursor on worker B | Local + Hosted Prod (partial) | **PARTIAL** | Hosted isolated controlled concurrent due race & cross-instance SSE cursor (`slots 13–16`) incomplete. |
| T11 Quota / Faults | SV | Shared RPM=1 lock contention, stub timeout/404/429, cooldown + direct MCP | Local `run.mjs isolated` (4 races, 1 winner each; stubs; direct MCP/REST) & `verify-full-gateway.mjs` (`slots 23–27`) | Local | **PARTIAL (Local PASS / Hosted Incomplete)** | Hosted isolated `slots 21–27` incomplete. |
| T11 Crash / AT | OD | Forced process crash between commit & serialization; audible screen-reader audio | None | — | **NOT RUN (Optional)** | Not mandatory per `checkpoint-h-closure.md`. |
| TS2688 | OD | Packaging TS2688 diagnostic during Vercel build | Observed twice on production builds; runtime unaffected | Hosted Build | **OPEN (Diagnostic)** | Unresolved build warning; no runtime failure observed. |

---

## 3. Accepted Evidence Inventory

- **Phases 0–6:** Accepted (`reports/phase-1.md` through `reports/phase-6.md`).
- **Phase 7A & 7B Core:** Accepted (`reports/phase-7a.md`, `reports/phase-7b.md`, `reports/phase-7b-neon.md`, `reports/phase-7b-hosted-rehearsal.json`).
- **Phase 8 & 9 Local:** Verified (`reports/phase-8.md`, `reports/phase-9.md`, `reports/phase-9-verification.txt`).
- **Corrective Production (A–F):** Retained on `dpl_CXsk7G74D29szTet7RJwYWqPN1U7` (`reports/checkpoint-h-hosted.md`, `reports/checkpoint-h-corrective.md`). Final owner production row: `18|13|12|14|3|0|12|0`, active child grants `0`, high-value INR 2058 delivered `1–5` with null deadline.
- **Local Rehearsals:**
  - `tests/checkpoint-h/run.mjs isolated` (`51/51`, exit `0`) + T8 slow-stream/pre-write cut (`checkpoint-h-t8-wait.png`, `checkpoint-h-t8-cut.png`) — `reports/checkpoint-h-closure.md`.
  - `tests/checkpoint-h/private/init-test.mjs` — PASS (`clean`, `resume`, `42804` rollback, allowed/denied runtime privileges, partial-state/role/identity rejections, redaction, `driver.mjs` precheck).
  - `tests/checkpoint-h/private/canary.mjs` — PASS (`37` offline denials, `52` signed slots, `53` total).
  - `verify-gateway-fix.mjs` — PASS (`POST /api/signup` `201`, cookie/CSRF/DB persistence, malformed JSON/content-type/oversized `403`, logout `204`).
  - `verify-full-gateway.mjs` — PASS (`slots 31, 32, 3–12, 19–20, 23–30`, nested `/mcp`, `REPREVIEW_REQUIRED`, confirm, replay, `409`, `404`, `503→200`, stubs, cooldown, direct MCP, logout/401/logout, `1/1/1` DB, `0` active grants).
  - *(Note: `verify-full-gateway.mjs` did not re-run `slots 13–18` or `21–22`; those remain covered by the earlier `51/51` `run.mjs isolated` run.)*
- **Isolated Hosted Partial Evidence (`twiggy-h-iso-b73162`):**
  - Vercel Authentication Standard Protection anonymous denial: **`302`** (`dpl_BgpJzGJ13cqaZZyz53P4wJQu318b`) — **PASS**.
  - `slot 0` (`GET /health/live`): **`200`** (`1517 ms`, `sin1`, pooled TLS + channel binding + `h_runtime_b73162` + `h_slots` + 6 migrations + `R001` + `D0001` + empty `users`/`orders`) — **PASS**.

---

## 4. Isolated Verification Failure History

| Attempt | Target / Deployment | Event & Exact Evidence | Root Cause | Layer |
|---|---|---|---|---|
| Setup 1 | `h_b73162` (`owner.mjs`) | `STOP fixture grants 42804 Do not rerun` | Positional `INSERT INTO dishes` omitted `'R001'` (`restaurant_id`), shifting integer `2` into boolean `jain_friendly` (reproduced locally; transaction rolled back cleanly). Fixed in `initialize.mjs` & `owner.mjs`; `driver.mjs` `neondb_owner` → `h_b73162_owner`. | Private harness |
| Deploy 1 | `twiggy-h-iso-b73162-ou1jbkqia` | Error in 1s: `api/index.mjs` pattern mismatch | CLI defaulted to Production and read root `vercel.json`. Fixed via `Set-Location` + `--environment preview`. | Private harness / CLI |
| Deploy 2 | `twiggy-h-iso-b73162-nogc1l4mz` | Error in 8s: `Output Directory "public" is empty` | Fixed in `build.mjs` by writing `public/robots.txt`. | Private harness |
| Run 1 | `dpl_BgpJzGJ13cqaZZyz53P4wJQu318b` | `302` denial, `slot 0` `200`, `slot 1` (`POST /api/signup`) **`503`** (`551 ms`, `nestedCount: 0, leased: 0`) | Unexpected non-`Problem` error before `reserve()` commit (`rate_events` empty in post-run `reconcile.mjs`). Exact `err.code` suppressed because `entry.mjs`/`app.ts`/`driver.mjs` did not log it. | Private harness |
| Diag 1 | `diag-slot2.mjs` (`dpl_84CENp3hmGtPBJ5ytTtKTkdaa8bV`) | `STOP deploy json missing` (deploy actually succeeded, `READY`, 0 requests) | Non-TTY piped `vc.js deploy` omits JSON. Separated into `send-slot2` mode reusing DPAPI `H_SIGN`. | Private harness |
| Diag 2 | `dpl_84CENp3hmGtPBJ5ytTtKTkdaa8bV` | `slot 2` (`POST /api/signup`) **`503`** (`2600 ms`, `acquired: 0, verbs: [], nestedCount: 0, leased: 0`) | Zero `missing_scope`/`connect_error`/`query_error`; failed inside Express before `db.connect()`. | Private harness |
| Run 2 | `dpl_EEuqLF9Q8qPqyVi2roB7WW7Y7Jd8` | `slot 31` (`POST /api/signup`) **`503`** (`1564 ms`, `nestedCount: 0, leased: 0`) | `req._body = true` is a **no-op** in `body-parser@2.4.0` (`node_modules/body-parser/lib/read.js:47` checks `onFinished.isFinished(req)`, not `_body`). `entry.mjs` mutated drained `req` and manually set `headers['content-length']`. Raw Vercel exception string was not directly logged. | Private harness |

**Classification:** All 7 failures above occurred in the custom private verification harness / CLI orchestration (`tests/checkpoint-h/private/`). **No main application defect has been demonstrated by these failures.**

---

## 5. Production Preservation Verification

- **Deployment ID:** `dpl_CXsk7G74D29szTet7RJwYWqPN1U7` (`twiggy-genie-staging`, `target: production`, `● Ready`, `sin1`, `api/index` 2.09 MB)
- **Aliases unchanged:** `https://twiggy-genie-staging-five.vercel.app`, `https://twiggy-genie-staging-23ad079.vercel.app`
- **Created:** `Sun Dec 27 2026 12:59:29 GMT+0530` (untouched throughout isolated work)
- **Upload manifest:** `71 / 71` files verified byte-for-byte against `reports/checkpoint-h-upload.sha256` (`3f1b0198e89fa7e5da2ec5f6fdfe393602dff29fa67db6fe3cb47111e1e89c0b`)
- **Production DB / orders:** Zero modifications, zero additional orders, zero live inference.

---

## 6. Final Invocation Budget Reconciliation

| Item | Units | Cumulative |
|---|---:|---:|
| Prior accepted baseline (Phase 7B + corrective A–F) | 244 | `244 / 300` |
| Isolated Run 1 (`dpl_BgpJzGJ13cqaZZyz53P4wJQu318b`: `302` denial + `slot 0` + `slot 1`, `0` nested) | 3 | `247 / 300` |
| Isolated Diag 2 (`dpl_84CENp3hmGtPBJ5ytTtKTkdaa8bV`: `slot 2`, `0` nested) | 1 | `248 / 300` |
| Isolated Run 2 (`dpl_EEuqLF9Q8qPqyVi2roB7WW7Y7Jd8`: `slot 31`, `0` nested) | 1 | **`249 / 300`** |
| **Unused / unassigned remaining capacity** | **51** | — |

---

## 7. Deferred Teardown Procedure (DO NOT EXECUTE UNTIL INDEPENDENT ACCEPTANCE)

All disposable resources remain preserved for review. After independent acceptance and owner authorization:

1. **Preserve redacted evidence** (`reports/checkpoint-h-final-review.md`, `reports/checkpoint-h-closure.md`, Vercel log summaries).
2. **Revoke & delete disposable Vercel project:** Delete project `twiggy-h-iso-b73162` (`prj_DmgX49En60XoCnlVhi8TKR87YCbk`) and revoke its automation bypass secret in the Vercel dashboard (confirm `twiggy-genie-staging` is untouched).
3. **Delete disposable Neon project:** Delete the isolated Neon Free project containing `h_b73162` / `h_b73162_owner` / `h_runtime_b73162` (confirm the production Neon project is untouched).
4. **Remove local disposable files (only after step 2–3):** Delete `.twiggy/h-b73162.sign.dpapi`, `.twiggy/h-b73162.release`, `.twiggy/h-b73162.sha256`, and `.twiggy/twiggy-h-iso-b73162/`.
5. **Confirm production preservation:** Re-verify `twiggy-genie-staging-five.vercel.app` still resolves to `dpl_CXsk7G74D29szTet7RJwYWqPN1U7` (`READY`, `sin1`).

---

## 8. Independent Acceptance Recommendation & Phase 10 Readiness

- **Verdict:** **`CONDITIONAL ACCEPTANCE — SPECIFIC REQUIREMENTS OUTSTANDING`**
- **Rationale:** Every mandatory hackathon requirement (M1–M5, required eval token, 8 MCP tools, G1 UI) plus Neon/Vercel core readiness (DB06–07, V03, routing, SDK, Inspector, cancellation, double approval, delivery, SSE replay) has hosted production evidence, and every incomplete hosted isolated fault/race case (`slots 3–30`) has passing local evidence (`run.mjs isolated` 51/51 + `verify-full-gateway.mjs`). The sole outstanding gap is the incomplete hosted isolated execution caused by the custom private gateway harness (`tests/checkpoint-h/private/`), not by a demonstrated application defect.
- **Phase 10 Readiness:** **Ready to start immediately after** (a) independent acceptance of this package, (b) deferred teardown authorization for `twiggy-h-iso-b73162` / `h_b73162`, and (c) separate Phase 10 live-inference budget and model-access authorization.
