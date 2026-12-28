# Twiggy Genie

**Local audit candidate, unpublished.** The last published baseline is cc98d85. Its active corrective deployment is recorded in [the release report](reports/corrective-production-release.md). Older deployment IDs and model scores below describe earlier snapshots. [Current local results and limitations](reports/independent-audit-remediation.md) supersede prior readiness claims for release decisions.


**India AI Open — Round 2 (AI Engineer: Build)**  
Safety-first, hybrid AI food-ordering agent separating natural-language interpretation from deterministic Commerce authority, backed by PostgreSQL 18 (Neon Free), Streamable HTTP MCP (`/mcp`), opt-in preference memory (`G2`), and simulated live order tracking (`G3`).

> The original organizer dataset README is preserved verbatim in [docs/DATASET_README.md](docs/DATASET_README.md).

## 1. Project Overview

LLM food-ordering agents often violate dietary/allergen constraints, hallucinate prices, or place unapproved orders. **Twiggy Genie** separates language interpretation from transaction authority:

- The **LLM** (`qwen/qwen3.8-27b` on Groq Free, or `qwen3:4b` locally on Ollama) only proposes structured actions (`search` / `clarify`).
- A **deterministic controller** (`apps/server/src/agent/controller.ts`) validates every proposal, applies hard restrictions (`extract()` / `literal()`), and crosses the real **Streamable HTTP `/mcp`** transport for every Commerce tool.
- **PostgreSQL + Commerce services** own eligibility, totals, ETA, confirmation capabilities, high-value double approval (>₹2,000), idempotency, order lifecycle, and SSE replay.

## 2. Feature Status

| Category | Requirement | Status | Summary |
| --- | --- | --- | --- |
| Mandatory | **M1** Auth, profiles, 4 diets, allergens, budget | **Implemented & Verified** | Argon2id, opaque revocable sessions (`__Host-twiggy`, `HttpOnly`, `SameSite=Strict`, CSRF), isolated `user_id` ownership |
| Mandatory | **M2** Commerce API & seeded catalogue | **Implemented & Verified** | 120 restaurants, 3,000 dishes, single active cart, ETA, hours, preview, checkout, cancellation (`≤ 45 s`) |
| Mandatory | **M3** Streamable HTTP MCP (`/mcp`, 8 tools) | **Implemented & Verified** | Official `@modelcontextprotocol/server` v2.6.0; verified with Inspector & `@modelcontextprotocol/client` v2.6.0 |
| Mandatory | **M4** Genie agent & web UI | **Implemented & Verified** | React + Vite UI, NDJSON streaming, visible MCP tool trace, live cart, explicit approve / double approval |
| Mandatory | **M5** Guardrails & prompt-injection defense | **Implemented & Verified** | Monotonic cap ratchet, unknown allergen blocking, AES-GCM quote envelopes, `> ₹2,000` double approval, `POLICY_BLOCKED` pause |
| Mandatory | **M6** End-to-end real-model evaluation (≥25 intents) | **Implemented & Verified** | Groq `16/25 (64.0%)`, Ollama `26/40 (65.0%)`, `0` unsafe commits ([reports/phase-10.md](reports/phase-10.md)) |
| Good-to-have | **G1** Streaming chat & visible tool calls | **Implemented & Verified** | NDJSON stream with live `MCP ACTIVITY` badges and timing |
| Good-to-have | **G2** Preference memory (opt-in) | **Implemented & Verified** | `profiles.memory_enabled`; recalls latest `DELIVERED` order only after live MCP `get_menu` re-validation; never auto-orders |
| Good-to-have | **G3** Live order tracking (simulated) | **Implemented & Verified** | Dataset-backed `0/15/45/90/150 s` transitions with SSE `Last-Event-ID` cursor replay |
| Optional | Hinglish / Voice / Weather / Group ordering | **Deferred** | Out of scope for final free-tier submission |

## 3. Technology Stack

TypeScript · React 19 + Vite 8.4.5 · Node.js 24.x + Express 5 · PostgreSQL 18 + Drizzle ORM · Zod 4.6.7 · Official MCP TypeScript SDK v2.6.0 · Groq Free (`qwen/qwen3.8-27b`) · Ollama (`qwen3:4b`) · Neon Free Singapore · Vercel Hobby (`sin1`).

## 4. Dataset Acquisition & Ingestion

Because raw dataset redistribution permission is not explicitly established, the original dataset files (`restaurants.json`, `restaurants.csv`, `dishes.json`, `dishes.csv`, `intents.json`) are excluded from this repository via `.gitignore`.

1. Obtain the official **Twiggy Genie dataset (v1)** from the India AI Open Round 2 organizer materials.
2. Place `restaurants.json`, `restaurants.csv`, `dishes.json`, `dishes.csv`, and `intents.json` directly in the **repository root** (preserving all original IDs such as `R001` and `D0001`).
3. Run database migrations and seed (commands below). Expected counts after seeding:
   - **120** restaurants (`R001`–`R120`, 6 cities)
   - **3,000** dishes (`D0001`–`D3000`, 25 per restaurant)
   - **40** evaluation intents (`intents.json`)
4. Verify dataset integrity with `npm run test:seed` (validates schema, counts, and foreign keys).
5. Run evaluations against the supplied intents with `npm run eval`.

## 5. Complete Reproducible Local Setup

```powershell
# 1. Install pinned dependencies (Node.js 24.x)
npm ci --include=dev --include=optional --ignore-scripts --no-audit --no-fund

# 2. Copy the safe environment template (fill values locally; never commit .env)
Copy-Item .env.example .env

# 3. Start disposable local PostgreSQL 18 cluster (127.0.0.1:55439), migrate & seed
npm run db:start
npm run db:migrate
npm run db:seed

# 4. Build all 4 workspaces (contracts, db, server, web) and verify bundle
npm run typecheck
npm run build

# 5. Start the integrated local application (frontend + backend + /mcp)
npm run auth:local

# 6. Run automated verification suites
npm run test:contracts
npm run test:support
npm run test:seed
npm run test:auth
npm run test:checkout
npm run test:lifecycle
npm run test:mcp
npm run test:agent

# 7. Run Phase 10 evaluation (separate provider cohorts)
npm run eval -- --mode deterministic --ids 1-40
npm run eval -- --mode ollama --ids 1-40
# For Groq Free (requires GROQ_API_KEY in the shell environment):
$env:GROQ_FREE_CONFIRMED = 'true'
npm run eval -- --mode groq --ids 1-25 --out phase-10-groq-v2

# 8. Stop local PostgreSQL cluster
npm run db:stop
```

### Environment Variables (`.env.example` — names only, no secrets)

- **Local defaults:** `NODE_ENV`, `PUBLIC_ORIGIN`, `INFERENCE_PROVIDER` (`ollama` or `groq`), `MODEL_ID` (`qwen3:4b` or `qwen/qwen3.8-27b`), `OLLAMA_BASE_URL`, `SESSION_TTL`, `TOKEN_TTL`, `EVAL_ENABLED`.
- **Hosted (Vercel Production):** `TWIGGY_HOSTED`, `PUBLIC_ORIGIN`, `INTERNAL_MCP_URL`, `NEON_DIRECT_HOST`, `NEON_POOL_URL`, `INFERENCE_PROVIDER`, `MODEL_ID`, `GROQ_FREE_CONFIRMED`, `GROQ_API_KEY`, `QUOTE_KEY_VERSION`, `QUOTE_KEY`, `CHAT_ENABLED`, `EVAL_ENABLED`, `SESSION_TTL`, `TOKEN_TTL`.

## 6. Hosted Endpoints, Test Logins & External MCP Usage

- **Live Public Application:** `https://twiggy-genie-staging-five.vercel.app` (last verified production alias, `dpl_A7GNN8NkyrFJxjqvyxTB8dtYsrkj`, region `sin1`)
- **MCP Endpoint:** `https://twiggy-genie-staging-five.vercel.app/mcp` (Streamable HTTP, `Authorization: Bearer <token>`)
- **Evaluator Token Endpoint:** `POST https://twiggy-genie-staging-five.vercel.app/api/eval/token`
- **Health Endpoints:** `GET /health/live` and `GET /health/ready`
- **Rollback Deployment Preserved:** `dpl_CXsk7G74D29szTet7RJwYWqPN1U7`

### Test Login Instructions (Browser UI)

No personal, privileged, or prior UAT credentials are published. Evaluators can create a fresh, isolated, unprivileged test account directly in the browser:

1. Open `https://twiggy-genie-staging-five.vercel.app` (works in incognito).
2. Click **New here? Create account**.
3. Enter any email address (e.g., `eval-user@example.com`), a password (≥ 12 characters), city (`Bengaluru`), diet (`Vegetarian`), delivery address, optional allergies, and maximum order budget (e.g., `3000`).
4. Click **Create account →**. All ordering and delivery is explicitly simulated (*no real payment or delivery*).

### Evaluator Token Contract (`POST /api/eval/token`)

Request a scoped, short-lived bearer token directly (no signup required):

```bash
curl -sS -X POST https://twiggy-genie-staging-five.vercel.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"city":"Bengaluru","diet":"veg","allergens":[],"budget":2000}'
```

Response (`200 OK`):

```json
{ "token": "<opaque-bearer-token>" }
```

Connect any Streamable HTTP MCP client (Inspector or `@modelcontextprotocol/client` v2.6.0) to `https://twiggy-genie-staging-five.vercel.app/mcp` with header:

```text
Authorization: Bearer <opaque-bearer-token>
```

### All 8 Exact MCP Tools

`search_restaurants` · `get_menu` · `add_to_cart` *(actions: `add`, `set`, `remove`, `swap`, `replace_cart`, `restrict`)* · `view_cart` · `preview_order` · `place_order` · `track_order` · `cancel_order`

## 7. Evaluation Results (Phase 10 — M6 / T9)

Evaluated locally against PostgreSQL 18 (`120` restaurants, `3,000` dishes, `40` supplied intents, fixed `19:00 IST` clock, fresh account per case). Full audit in [reports/phase-10.md](reports/phase-10.md).

| Metric | Ollama `qwen3:4b` `v3` (1–40) | Ollama `v3` (1–25) | **Groq `qwen/qwen3.8-27b` `v2` (1–25)** |
| --- | ---: | ---: | ---: |
| **Genuine task success** | **`26/40` (`65.0%`)** | `16/25` (`64.0%`) | **`16/25` (`64.0%`)** |
| **Unsafe committed / attempted** | **`0 / 0`** | **`0 / 0`** | **`0 / 0`** |
| **Infra / model errors** | **`0 / 0`** | **`0 / 0`** | **`0 / 0`** |
| **Live LLM coverage** | `23/40` (`57.5%`) | `14/25` (`56.0%`) | **`14/25` (`56.0%`)** |
| **Avg MCP tool calls / case** | `2.10` (`84`) | `2.08` (`52`) | **`2.04` (`51`)** |
| **Latency — Det (`med / p95`)** | `227 / 301 ms` | `223 / 301 ms` | **`279 / 332 ms`** |
| **Latency — LLM (`med / p95`)** | `5,097 / 5,530 ms` | `5,234 / 5,609 ms` | **`695 / 891 ms`** |
| **Tokens (in / out / reasoning)** | `1,930 / 607 / 0` | `1,177 / 371 / 0` | **`6,047 / 761 / 0`** |
| **Incremental API cost** | **₹0** | **₹0** | **₹0** *(pending dashboard check)* |

- **Matched cohort (`IDs 1–25`):** **25/25 identical per-case outcomes** between Groq and Ollama; Groq was **`7.5×` faster** at median LLM latency (`695 ms` vs `5,234 ms`).
- **Historical production UAT (`dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6`):** All 15 stages passed with **0 P0/P1/P2 defects** ([reports/final-production-user-acceptance.md](reports/final-production-user-acceptance.md)), including high-value double approval (`₹2,058`), full `150 s` `PLACED → DELIVERED` lifecycle + SSE `Last-Event-ID` replay, `<45 s` cancellation, G2 memory recall/isolation, and independent `@modelcontextprotocol/client` v2.6.0 discovery of exact 8 tools.

## 8. Operations & Maintenance Checklist (Through 31 January 2027)

Free-tier providers (Vercel Hobby, Neon Free, Groq Free) do not offer commercial uptime SLAs. To keep the deployment accessible through 31 January 2027:

- **Vercel Hobby:** Confirm `twiggy-genie-staging` stays active, within free bandwidth/function invocation limits, and no deployment protection gate is enabled on production.
- **Neon Free (`twiggy_genie`):** Confirm database remains unpaused/within free compute & storage limits.
- **Groq Free (`GROQ_API_KEY`):** Confirm key validity and free-tier rate/token quotas periodically; avoid unnecessary live inference.
- **Periodic spot checks (lightweight):** Probe `GET /health/live`, `GET /health/ready`, `POST /api/eval/token`, MCP `tools/list`, and incognito landing page load.

## 9. Known Limitations

- **Checkpoint H / T11:** Conditionally closed (`249/300` hosted units). Core production checks passed; isolated hosted T11 fault/race checks remain **`PARTIAL — Local PASS / Hosted Isolated Incomplete`** (retired private harness issue; no demonstrated main app defect).
- **Simulated delivery (G3):** Order status updates are simulated dataset-backed transitions (`0/15/45/90/150 s`), not external delivery-partner webhooks.
- **Evaluation recall:** Under-completed cases (`9` Groq / `14` Ollama) are broad category/preference phrases handled safely (`0` unsafe commits) rather than auto-guessed.
- **P3 visual polish (deferred):** On mobile `390×844` (`uat-02-landing-mobile.png`), the landing dosa plate illustration slightly overlaps the trailing edge of `"Good food,"` without clipping any interactive control.
- **Diagnostics:** Non-fatal `TS2688` packaging warning observed on Vercel builds; runtime unaffected. Direct Groq dashboard usage/billing reconciliation remains pending owner check.
- **Dataset exclusion:** Raw organizer dataset files are `.gitignore`d pending redistribution rights confirmation.

## 10. AI Usage Log

This project was developed with AI engineering assistance (explicitly permitted by the India AI Open Round 2 rules). Code and documentation were iteratively planned, generated, reviewed, tested, and verified by the participant using the following tools:

| Tool | Role in Development |
| --- | --- |
| **ChatGPT** | Early architecture brainstorming, requirement decomposition, risk analysis, and hackathon planning review |
| **Codex** | Phased implementation across backend, Drizzle schema/migrations, Commerce API, MCP server, deterministic Genie controller, React UI, automated test suites, Phase 0–9 reports, and Checkpoint H diagnostics |
| **Antigravity** | Continuation from Checkpoint H closure through Phase 10 evaluation runner & `proposals.ts` NLP fixes, Groq pacing/deadline fix, Phase 11 G2 preference memory (`preferences.ts`), Phase 12 security/release audit, final Vercel production deployment (`dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6`), live production headless Chrome UAT (`reports/final-production-user-acceptance.md`), documentation alignment, and local Git publication preparation |

All evaluation metrics, test outcomes, failure histories, and limitations reported in this repository reflect actual tool executions and preserved artifacts under `reports/`.

## 11. Walkthrough & Architecture

- [ARCHITECTURE.md](ARCHITECTURE.md) — system architecture diagram, complete database data model, security flows, and trade-offs.
- [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) — 20-minute demo script and technical interview walkthrough covering deterministic confirmation IDs, ask-vs-act gating, real evaluation failures/fixes, and before/after results.

## Local audit changes and AI usage

Codex assisted with interpreting the audit, implementing scoped cart memory, search and accessibility changes, and running isolated regressions and local Qwen3 4B. Groq measurements below or above from previous releases are historical. No publication or hosted verification took place in this remediation. See [walkthrough](docs/WALKTHROUGH.md) for the current local flow. Use `node evals/vnext.mjs` to rescore the recorded comparisons with the original dataset present. The 72-file candidate inventory is `reports/remediation-release-v1.sha256`.
