# Phase 11 — G2 Preference Memory & G3 Live Order Tracking Report

**Date:** 27 December 2026  
**Verdict:** **READY FOR INDEPENDENT PHASE 11 ACCEPTANCE**  
**Production Deployment:** Preserved unchanged at `dpl_CXsk7G74D29szTet7RJwYWqPN1U7` (`twiggy-genie-staging-five.vercel.app`, `READY`, `sin1`)  
**Phase 12:** Not started

---

## 1. Original Phase 11 Scope & Pre-Existing Implementation Discovery

Per `IMPLEMENTATION_ROADMAP.md` and the hackathon brief:
- **G2 (Preference Memory):** `profiles.memory_enabled` boolean column (default `false`) already existed in PostgreSQL (`0000_storage.sql`) and `profiles.ts` (`POST /api/signup`, `PATCH /api/profile`). `controller.ts` previously returned a static stub (`"No verified usual order is available..."`).
- **G3 (Live Order Tracking):** Already fully implemented in `apps/server/src/commerce/orders.ts` and `apps/server/src/routes/orders.ts` (`GET /api/orders/:order_id`, `POST /api/orders/:order_id/cancel`, `GET /api/orders/:order_id/events` SSE with `Last-Event-ID` cursor replay, `20 s` deadline, abort propagation, monotonic `seq`, `404` owner isolation, terminal `next_due_at = null`). Verified as **simulated dataset-backed transitions** (`0 / 15 / 45 / 90 / 150 s`), not external delivery-partner integrations.
- **Database migrations:** **None required** (existing 6 migrations sufficient).
- **Optional bonus items (Hinglish, voice, weather, group ordering):** Intentionally deferred to avoid unnecessary scope expansion and keep free-tier safety intact.

---

## 2. Files Added and Modified

- **Added:** [apps/server/src/agent/preferences.ts](file:///E:/Project/India%20ai%20open/1797832421911-twiggy_genie_v1/twiggy_genie_v1/apps/server/src/agent/preferences.ts)
  - `readUsualOrder(db, userId)` — strictly scoped by authenticated `user_id`; checks `profiles.memory_enabled` first (`OPTED_OUT` without querying `orders` when `false`); returns only the latest `DELIVERED` order + `order_items` (`NO_HISTORY` if none).
  - `formatUsualReply(result, eligibleNames, blockedNames)` — clear opted-out / empty / restricted / eligible guidance; never claims an order was placed or authorizes checkout.
- **Modified:** [apps/server/src/agent/controller.ts](file:///E:/Project/India%20ai%20open/1797832421911-twiggy_genie_v1/twiggy_genie_v1/apps/server/src/agent/controller.ts)
  - Replaced the static `/usual/` stub with `readUsualOrder(db, t.user)` + real MCP `call('get_menu', ...)` eligibility re-validation so **current** hard dietary, allergen, availability, open-hours, and budget rules always take precedence over historical preferences.
- **Added:** [tests/agent/preferences.test.ts](file:///E:/Project/India%20ai%20open/1797832421911-twiggy_genie_v1/twiggy_genie_v1/tests/agent/preferences.test.ts) (`4` unit tests covering opt-out, no history, strict `user_id` + `DELIVERED` scoping, and hard-restriction / no-auto-order guarantees).
- **Type fixes:** Minor strict-TS narrowing annotations in `evals/runner.ts` and `tests/agent/preferences.test.ts` (zero behavior change).

---

## 3. Verification Commands & Actual Results

| Check | Command | Result |
|---|---|---|
| TypeScript strict | `npm run typecheck` | **PASS** (`0` errors) |
| Full workspace build & bundle scan | `npm run build` | **PASS** (4 workspaces, Vite `1.57 s`, bundle scan 4 files) |
| Unit & contract suites | `vitest run tests/agent/preferences.test.ts tests/evals tests/contracts tests/cart tests/support` | **PASS** (`6` files, **`51 / 51`** tests) |
| Agent turn parser tests | `node --test tests/agent/turns.mjs` | **PASS** (`4 / 4`) |
| G3 order lifecycle & SSE (PostgreSQL) | `node scripts/database.mjs lifecycle` | **PASS** (`9 / 9` groups: exact deadlines, `404` foreign isolation, `151 s` catch-up, concurrent overdue reconciliation, `44.999/45 s` cancel boundary, two-pool cancel race, terminal SSE replay, zero SQL lease during wait & client abort) |
| Agent controller & high-value (PostgreSQL) | `node scripts/database.mjs agent` | **PASS** (`92` nested requests: order, reload, double approval, replay, cooldown, takeover, stale fence) |
| Post-commit cut & turn recovery (PostgreSQL) | `node scripts/database.mjs agent-recovery` | **PASS** (`113` nested requests: no duplicate, no open tx during stream wait) |

- **Additional Groq quota consumed:** **`0`** (Phase 10 remains `16/50` accounted, `34` remaining).
- **Unsafe committed actions:** **`0`**.
- **Free-tier compatibility:** Zero new dependencies, zero vector DB, zero extra LLM calls, zero schema migrations.

---

## 4. Phase 10 Accepted Record Retained

- Ollama `qwen3:4b` `v3`: **`26/40` (`65.0%`)** genuine task success · `23/23` live LLM calls · `0` errors · `0` unsafe commits · matched-cohort median LLM latency `5,234 ms`.
- Groq Free `qwen/qwen3.8-27b` `v2`: **`16/25` (`64.0%`)** genuine task success · `14/14` live LLM calls · `0` errors · `0` unsafe commits · median LLM latency `695 ms` · cumulative `16/50` accounted (`34` remaining; dashboard cost reconciliation pending).
- Matched-cohort parity (`IDs 1–25`): **`25/25` identical outcomes**.

---

## 5. Preserved State & Verdict

- **Checkpoint H:** Conditionally closed (`249/300`, T11 `PARTIAL — Local PASS / Hosted Isolated Incomplete`).
- **Production:** Untouched (`dpl_CXsk7G74D29szTet7RJwYWqPN1U7`).
- **Dataset `README.md`:** Intact.
- **Verdict:** **`READY FOR INDEPENDENT PHASE 11 ACCEPTANCE`** *(Phase 12 not started.)*
