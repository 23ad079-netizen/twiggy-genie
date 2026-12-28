# Twiggy Genie — Architecture

## Local audit candidate · 28 December 2026

Conversation context carries a previous delivered order reference or bounded choice IDs, plus profile revision, cart identity, cart version and policy revision. The authenticated controller re-reads consent and delivered history, groups quantities for current MCP menu checks and totals paise before offering an edit. A single line goes through add_to_cart. Multiple lines require explicit individual edits because no atomic multi-line tool exists. Browser choice metadata and quote sample time are optional chat fields. MCP and evaluator token contracts are unchanged. The display uses elapsed monotonic time and a capped countdown. Commerce enforces expiry.


Implemented architecture for the India AI Open Round 2 submission. One TypeScript npm workspace deployed to a single Vercel Hobby project (`sin1`) serving static Vite assets, Express 5 REST APIs, NDJSON Genie chat stream, and Streamable HTTP `/mcp`, backed by Neon Free PostgreSQL 18.

## 1. System Architecture Diagram

```mermaid
flowchart LR
  UI["React 19 + Vite UI"] -->|cookie + CSRF + NDJSON| Agent["Genie Controller (controller.ts)"]
  UI -->|signup / login / profile| Auth["Identity & Grants (auth/)"]
  Agent -->|structured proposal| Model["LLM (Groq Free / Local Ollama)"]
  Agent -->|user-scoped bearer| MCP["Streamable HTTP /mcp (8 tools)"]
  Ext["SDK / Inspector"] -->|bearer token| MCP
  Eval["evals/runner.ts"] --> Agent
  MCP --> Commerce["Commerce Services (commerce/)"]
  API["REST Adapter (routes/)"] --> Commerce
  Commerce --> DB[("PostgreSQL 18 / Neon Free (Drizzle + 6 SQL migrations)")]
  Auth --> DB
  Agent -->|opt-in G2 recall| Prefs["preferences.ts"]
  Prefs --> DB
  Commerce -->|request-driven transitions| Sim["Simulated Lifecycle (orders.ts)"]
  Sim --> DB
  Commerce -->|persisted seq events| SSE["SSE /api/orders/:id/events"]
  SSE --> UI
```

## 2. Layer Responsibilities

| Layer | Location | Responsibility |
| --- | --- | --- |
| **Web UI** | `apps/web` | Auth, delivery profile (`memory_enabled`), NDJSON chat stream, visible MCP tool trace, live cart, explicit confirmation & `> ₹2,000` double approval, SSE tracking panel |
| **HTTP Server** | `apps/server/src/app.ts` | Express 5 routes, strict `Origin`/CSRF/cookie enforcement, `Cache-Control: no-store`, sanitized error envelope |
| **Identity** | `apps/server/src/auth/` | Argon2id hashing, opaque DB grants (`SESSION`, `GENIE`, `HOST`, `EVAL`), immediate revocation, rate limiting (`limits.ts`), AES-GCM quote envelopes (`quote-envelope.ts`) |
| **Commerce** | `apps/server/src/commerce/` | Catalogue search & ETA, cart policy (`policy.ts`), pricing, previews, idempotent checkout (`checkout.ts`), simulated order lifecycle & SSE (`orders.ts`) |
| **MCP Transport** | `apps/server/src/mcp/` | Official `@modelcontextprotocol/server` v2.6.0 mounting 8 typed tools over Streamable HTTP with `20 s` deadline and clean transport disposal |
| **Genie Agent** | `apps/server/src/agent/` | Deterministic controller (`controller.ts`), NLP extraction/gating (`proposals.ts`), free-only LLM providers (`providers.ts`), rolling quota ledger (`quota.ts`), G2 preference memory (`preferences.ts`), turn fencing (`turns.ts`) |
| **Database** | `packages/db/` | Drizzle ORM schema (`schema.ts`), 6 additive SQL migrations (`0000_storage.sql`–`0005_confirmation_guard.sql`), immutable order/history triggers, partial unique indexes, restricted runtime role |
| **Contracts** | `packages/contracts/` | Shared Zod 4.6.7 schemas for HTTP, NDJSON chat events, cart, quotes, and all 8 MCP tools |

## 3. Data Model (PostgreSQL 18 — 19 Tables)

```mermaid
erDiagram
  users ||--o| profiles : has
  users ||--o{ grants : owns
  users ||--o{ carts : owns
  users ||--o{ orders : places
  users ||--o{ conversations : owns
  users ||--o{ requests : deduplicates
  conversations ||--o{ turns : contains
  restaurants ||--o{ dishes : serves
  carts ||--o{ cart_items : contains
  dishes ||--o{ cart_items : references
  carts ||--o{ confirmations : previews
  confirmations ||--o| quote_envelopes : sealed_in
  confirmations ||--o{ approval_events : records
  orders ||--o{ order_items : snapshot
  orders ||--o{ order_status_history : tracks
```

Supporting operational tables: `inference_windows` (rolling LLM quota accounting), `rate_events` (signup/chat/eval/model rate limiting), and `seed_runs` (idempotent dataset ingestion metadata).

Key database invariants enforced by SQL migrations:
- **Single active cart** per user and **single active quote** per cart via partial unique indexes.
- **Immutable order items and status history** via database triggers (no silent mutation or deletion).
- **Least-privilege runtime role** (`twiggy_runtime`) granted explicit column-level permissions (`scripts/runtime-grants.sql` + `scripts/runtime-agent-grants.sql`); no `DROP`, `CREATE`, or `DELETE` on orders/restaurants/dishes.

## 4. Authentication & User Isolation

- Browser auth uses Argon2id passwords, opaque revocable DB sessions (`__Host-twiggy`, `HttpOnly`, `SameSite=Strict`), strict `Origin` checks, and `x-csrf-token` on mutating requests.
- MCP auth uses short-lived scoped bearer tokens (`GENIE` bound to the web session for agent calls, `HOST` for user MCP tokens, `EVAL` for `POST /api/eval/token`).
- Every Commerce, cart, order, SSE, and preference-memory query strictly scopes by authenticated `user_id`; cross-user access returns `404`.

## 5. Cart, Checkout, Confirmation IDs & High-Value Double Approval

1. **Monotonic cart policy (`policy.ts`):** Explicit dietary, allergen (including unknown-tag blocking), budget, spice, and ETA constraints survive failed edits. Tightening `max_total` persists until the user explicitly confirms `POST /api/shopping-session/end`.
2. **Checkout preview (`preview_order`):** Snapshots cart version, prices, fee, ETA, `profile_revision`, and `policy_revision`, minting a single-use `confirmation_id`.
3. **Deterministic confirmation isolation (`quote-envelope.ts`):** Raw `confirmation_id` is encrypted in PostgreSQL (`quote_envelopes`, AES-GCM via `QUOTE_KEY`) and **never** exposed to the browser or LLM. The UI only sees an opaque `display_id`.
4. **High-value double approval (`> ₹2,000` / `200000` paise):** The first approval returns `EXTRA_REQUIRED` with a distinct descending challenge quote (`approval_events`, zero order committed). Replaying the first token returns `409 INVALID_CONFIRMATION`. Only the second explicit approval commits the order.
5. **Idempotency (`requests`):** Keyed by `(user_id, operation, key)` with `payload_digest`. Exact replay returns the original receipt; modified payload returns `409`.

## 6. Deterministic-First Agent & Guardrails

1. `POST /api/chat` validates Origin, reserves chat rate limit, claims a fenced turn (`turns`), and mints a short-lived `GENIE` bearer token.
2. `proposals.ts` (`extract()` / `literal()`) extracts explicit restrictions and flags ambiguous/unsafe language. Prompt injections in untrusted restaurant descriptions or user input are treated strictly as data and pause ordering (`POLICY_BLOCKED`).
3. For `"usual"` requests, `preferences.ts` (`readUsualOrder()`) checks `profiles.memory_enabled`, reads only the user's latest `DELIVERED` order, and re-validates every item via live MCP `get_menu` — never auto-orders.
4. Eligible unresolved natural-language requests call Groq Free `qwen/qwen3.8-27b` (`reasoning_effort: none`) or local Ollama `qwen3:4b` (`think: false`), validate the structured proposal with Zod, and execute MCP tools over Streamable HTTP `/mcp`.
5. Every tool call streams back as NDJSON (`MCP ACTIVITY`), and the MCP transport is cleanly closed and disposed after the turn.

## 7. Simulated Live Order Tracking & SSE (G3)

`orders.ts` performs request-driven catch-up transitions: `PLACED` (`0 s`), `ACCEPTED` (`15 s`), `PREPARING` (`45 s`), `OUT_FOR_DELIVERY` (`90 s`), `DELIVERED` (`150 s`). Cancellation succeeds only in `PLACED`/`ACCEPTED` (`< 45 s`). `GET /api/orders/:id/events` replays `Last-Event-ID` cursors strictly in monotonic `seq` order, holds zero database connections during waits, and enforces a `20 s` stream cap.

## 8. Deployment Architecture

- **Frontend + Backend + MCP:** Single Vercel Hobby serverless deployment (`api/index`, `sin1`, Node 24.x) serving static Vite assets (`dist`) and Express 5 routes.
- **Database:** Neon Free PostgreSQL 18 (Singapore), pooled runtime connection for requests and direct connection only for migrations/seeding.
- **Active Deployment:** `dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6` (`https://twiggy-genie-staging-five.vercel.app`). Rollback preserved: `dpl_CXsk7G74D29szTet7RJwYWqPN1U7`.

## 9. Architectural Trade-Offs

| Decision | Benefit | Trade-Off |
| --- | --- | --- |
| **Deterministic-first controller + regex gating** | `0` unsafe commits across all evaluations; `227–279 ms` fast path; tiny token spend | Lower single-turn recall on broad category phrases (`64–65%` genuine task success) |
| **Encrypted server-side `quote_envelopes`** | LLM/prompt injection can never forge or leak a checkout capability | Adds envelope table + server key (`QUOTE_KEY`) management |
| **Request-driven simulated order lifecycle** | Zero background cron jobs; works cleanly on serverless free tiers | Transitions materialize on read/SSE poll rather than external push webhooks |
| **Shared Express + Vite + `/mcp` single deployment** | Simple free-tier Vercel Hobby hosting; identical Commerce logic for REST & MCP | Tighter serverless function timeouts (`20 s` SSE window, `18 s` provider timeout) |
| **Opt-in SQL-backed preference memory (`G2`)** | Zero vector DB cost, strict `user_id` scoping, live eligibility re-validation | Recalls only the latest `DELIVERED` order rather than semantic meal embeddings |

## 10. Known Limitations

- **Checkpoint H / T11:** Conditionally closed (`249/300`); isolated hosted fault/race checks remain `PARTIAL — Local PASS / Hosted Isolated Incomplete` (private harness retired; no demonstrated main app defect).
- **Simulated delivery:** Order transitions are simulated dataset-backed timers (`0/15/45/90/150 s`), not real external delivery webhooks.
- **Free-tier providers:** No commercial SLA on Vercel Hobby, Neon Free, or Groq Free.
- **Diagnostics:** Non-fatal `TS2688` packaging warning on Vercel build; minor P3 mobile landing illustration overlap (`uat-02-landing-mobile.png`).
