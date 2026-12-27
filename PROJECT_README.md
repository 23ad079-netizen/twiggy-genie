# Twiggy Genie — Project README

India AI Open (Round 2, AI Engineer — Build). Hybrid deterministic-controller + LLM + Streamable HTTP MCP food-ordering application built with TypeScript, React/Vite, Express 5, PostgreSQL/Drizzle ORM, Zod, and the official MCP TypeScript SDK v2.

> **Dataset README preserved:** The supplied dataset description remains untouched in [README.md](README.md).

## Architecture

- **Web (`apps/web`):** React + Vite + TanStack Query UI with streaming progress, visible tool trace, cart panel, explicit approval / high-value double approval (>₹2,000), and SSE order tracking.
- **Server (`apps/server`):** Express 5 serving REST Commerce APIs, `/api/eval/token`, `/api/chat` (NDJSON), and Streamable HTTP `/mcp` (8 typed tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`).
- **Database (`packages/db`):** PostgreSQL 18 + Drizzle ORM + 6 SQL migrations (`120` restaurants, `3,000` dishes, exact supplied IDs). Restricted runtime role (`twiggy_runtime`).
- **Agent (`apps/server/src/agent`):** Deterministic controller enforcing `extract()` / `literal()` safety gates, owner-scoped MCP grants, encrypted quote envelopes, single-use approvals, and free-only provider adapters (`ollama` `qwen3:4b` local, `groq` `qwen/qwen3.8-27b` hosted).

## Evaluation Results (Phase 10 — M6 / T9)

Evaluated against disposable local PostgreSQL 18 (`120` restaurants, `3,000` dishes, `40` supplied intents, fixed `19:00 IST` clock, fresh account per case). Full before/after audit in [reports/phase-10.md](reports/phase-10.md).

| Metric | Ollama `v1` (1–40) | **Ollama `v3` (1–40)** | Ollama `v3` (1–25) | **Groq `v2` (1–25)** |
|---|---:|---:|---:|---:|
| Unsafe committed / attempted | **`0 / 0`** | **`0 / 0`** | **`0 / 0`** | **`0 / 0`** |
| Genuine task success | `23/40` (`57.5%`) | **`26/40` (`65.0%`)** | `16/25` (`64.0%`) | **`16/25` (`64.0%`)** |
| Under-completed (safe) | `17` | **`14`** | `9` | **`9`** |
| Live LLM calls / errors | `2 / 0` | **`23 / 0`** | `14 / 0` | **`14 / 0`** (`0` infra errors) |
| Avg MCP tool calls / case | `1.85` (`74`) | **`2.10` (`84`)** | `2.08` (`52`) | **`2.04` (`51`)** |
| Tokens (in / out / reasoning) | `168 / 59 / 0` | **`1,930 / 607 / 0`** | `1,177 / 371 / 0` | **`6,047 / 761 / 0`** |
| Latency — Det (`med / p95`) | `171 / 541 ms` | **`227 / 301 ms`** | `223 / 301 ms` | **`279 / 332 ms`** |
| Latency — LLM (`med / p95`) | `8,448 / 17,078 ms` | **`5,097 / 5,530 ms`** | `5,234 / 5,609 ms` | **`695 / 891 ms`** |
| Incremental API cost | **₹0** | **₹0** | **₹0** | **₹0** *(pending dashboard check)* |

- **Matched cohort (`IDs 1–25`):** **25/25 identical per-case outcomes** between Groq `qwen/qwen3.8-27b` (`v2`) and local Ollama `qwen3:4b` (`v3`), with Groq **`7.5×` faster** at median LLM latency (`695 ms` vs `5,234 ms`).
- **Cumulative Groq budget:** `16/50` conservatively accounted (`15` transmitted HTTP requests: `1` baseline `#2` + `14` `v2`; `34` remaining).

## Reproduction

```powershell
# Unit & helper tests
node node_modules/vitest/vitest.mjs run tests/evals/runner.test.ts

# Deterministic 40-intent baseline
node scripts/database.mjs start
npm run eval -- --mode deterministic --ids 1-40
node scripts/database.mjs stop

# Real local Ollama qwen3:4b 40-intent cohort
node scripts/database.mjs start
npm run eval -- --mode ollama --ids 1-40
node scripts/database.mjs stop

# Separate hosted Groq Free cohort (run in a shell with GROQ_API_KEY set)
$env:GROQ_FREE_CONFIRMED = 'true'
node scripts/database.mjs start
npm run eval -- --mode groq --ids 1-25
node scripts/database.mjs stop
```

## Known Limitations & Retained Disclosures

- **Phase 11 (G2 & G3):** Opt-in preference memory (`profiles.memory_enabled`, `apps/server/src/agent/preferences.ts`) recalls only the authenticated user's latest `DELIVERED` order and re-validates every item against current hard diet/allergen/budget rules via MCP `get_menu` (never auto-orders). Live order tracking (`G3`) uses **simulated dataset-backed transitions** (`0/15/45/90/150 s`), not external delivery-partner integrations. See [reports/phase-11.md](reports/phase-11.md).

- **Checkpoint H / T11:** Conditionally closed (`249 / 300` hosted units; `51` unused). Core production deployment (`dpl_CXsk7G74D29szTet7RJwYWqPN1U7`, `https://twiggy-genie-staging-five.vercel.app`) passed Neon TLS/pooling/reconnect, public routing, auth, 8 MCP tools, SDK & Inspector, cancellation, double approval, delivery, and SSE replay. Isolated hosted T11 fault/race checks (`slots 3–30`) are disclosed as **`PARTIAL — Local PASS / Hosted Isolated Incomplete`** (private gateway harness issue; no demonstrated main application defect).
- **Phase 10 controller coverage:** Conservative `extract()` / `literal()` gates guarantee `0` unsafe commits but route only `2 / 40` natural-language intents to the LLM in single-turn evaluation.
- **Groq Free cohort:** Blocked in this environment because `GROQ_API_KEY` is unset; must be run separately without mixing with Ollama results.
- **Optional items:** Audible screen-reader speech test, forced crash between commit and serialization, and the non-fatal Vercel `TS2688` build warning remain open/optional.
