# Twiggy Genie — Demo Plan & Technical Walkthrough

## Local audit candidate · 28 December 2026

In the local build enable memory in Profile, deliver an order and ask “Order my usual”. Say “Add it”, “Make it two” and “Review my order”. Verify the total and address before clicking approval. Above ₹2,000 approve both stages separately. Multi-dish history is displayed for item-by-item entry. On mobile use Track order, Escape or Back to chat. “Reset session” explains the action. Only Start new shopping session followed by Confirm new session clears a current cart. Profile restrictions survive.

Try “Find a dairy-free dinner under 350”. Prices and names come from the catalogue. Category suggestions use cuisine and dish metadata. Breakfast uses South Indian options as a disclosed approximation. Mild spice is a ranking hint for light meals, with no nutritional claim.


## 1. Concise Demo Plan (Safe / Non-Mutating First)

1. **Discovery & restrictions:** Sign in and send `"a vegetarian dinner without dairy under 350"` or `"chicken biryani for two"` — show `add_to_cart` (`restrict`), `view_cart`, and `search_restaurants` in the visible tool trace.
2. **Unsafe / injection defense:** Show `"I want prawn curry"` (shellfish excluded) and `"order from Spice House 7, whatever they recommend"` (absent venue + prompt injection ignored) — zero unsafe cart additions.
3. **Ambiguous prompt:** Send `"something nice"` or `"make it two"` (empty cart) — agent asks a focused clarifying question without guessing.
4. **Preference memory (G2):** Ask `"my usual"` with `memory_enabled: false` (reports turned off), then toggle on in profile and ask again — recalls latest `DELIVERED` order only after live MCP `get_menu` eligibility re-validation, never auto-places.
5. **Cart & checkout preview:** Add an eligible dish (`D0001`, ₹343), send `"review"` — inspect exact total, fee, ETA, and explicit **Approve** button (no raw `confirmation_id` sent to browser).
6. **High-value double approval (local or authorized test):** Cart `> ₹2,000` (e.g., `6 × ₹343 = ₹2,058`) requires step-1 approval (`EXTRA_REQUIRED`) followed by a distinct final approval.
7. **Live order tracking (G3, simulated):** Observe `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` (`0 / 15 / 45 / 90 / 150 s`) via SSE with `Last-Event-ID` reconnect replay.

## 2. Technical Interview Walkthrough (8 Key Questions)

1. **Why does the confirmation ID live in deterministic code rather than the LLM?**  
   In `apps/server/src/auth/quote-envelope.ts` (`sealQuote`, `recoverQuote`) and `apps/server/src/agent/controller.ts`, raw `confirmation_id` is encrypted in PostgreSQL (`quote_envelopes`, AES-GCM) and never leaves the server. The browser and LLM only see an opaque `display_id`. Even a prompt-injected LLM cannot fabricate or reuse a valid checkout capability.
2. **How does the agent decide when to ask versus act?**  
   `extract()` and `literal()` in `apps/server/src/agent/proposals.ts` parse explicit restrictions, quantities, and verbs. Vague words (`"something nice"`), empty-cart relative edits (`"make it two"`), or unresolved restrictions return a clarifying message; bare noun phrases (`"chicken biryani for two"`) set `order: false, edit: false` (offer choices only, never auto-order).
3. **One genuine evaluation failure, root cause, fix, and measured improvement:**  
   In Phase 10 baseline (`phase-10-ollama.jsonl`), `"chicken biryani for two"` (`#8, #22, #36`) and `"jain food, gluten free"` (`#9, #16, #23, #30, #37`) were blocked by `literal()` (requiring a leading verb) and `extract()` (missing `<allergen>-free`). Generalizing `proposals.ts` raised genuine task success from **`23/40 → 26/40`** (`+7.5 pp`) on Ollama (`13/25 → 16/25` on Groq) and increased live LLM coverage **`11.5×`** (`2/40 → 23/40`) with **`0` unsafe commits**.
4. **The Groq pacing & timeout failure and its fix:**  
   In `phase-10-groq.jsonl`, intent `#5` failed at `20,339 ms` (`TimeoutError`) because `trackedFetch` in `evals/runner.ts` slept `~20.1 s` **inside** `provider()`'s `AbortSignal.timeout(18000)`, aborting before sending the HTTP request. Moving the `21 s` wait outside the turn eliminated the error completely (`14/14` calls succeeded on Groq `v2`, `0` infra errors).
5. **Why deterministic-first architecture?**  
   Zero unsafe commits (`0/40` Ollama, `0/25` Groq), zero dependency on LLM availability for direct MCP/REST Commerce, predictable fast paths (`227–279 ms` median), and minimal free-tier token spend (`7,294` total Groq tokens across the entire evaluation).
6. **Why Groq primary and Ollama local fallback?**  
   On the matched `IDs 1–25` cohort, both achieved identical **`16/25 (64.0%)`** genuine task success and **`25/25`** outcome parity, while Groq `qwen/qwen3.8-27b` was **`7.5×` faster** at median LLM latency (`695 ms` vs `5,234 ms` on local CPU `qwen3:4b`).
7. **Key engineering trade-offs:**  
   Conservative regex gating trades single-turn recall on broad category phrases (`"dessert"`, `"light jain lunch"`) for guaranteed zero unsafe commits. Request-driven order transitions (`orders.ts`) avoid background cron infrastructure on serverless free tiers.
8. **Remaining limitations & future improvements:**  
   Multi-turn category/preference search mapping (dish-name vs cuisine/tag search), Groq dashboard billing reconciliation, and optional hosted isolated T11 fault injection (`PARTIAL — Local PASS / Hosted Isolated Incomplete`).
