# Twiggy Genie — Final Live Production End-to-End User Acceptance Testing Report

**Date:** 2026-12-27 (IST)  
**Target Environment:** Production (`https://twiggy-genie-staging-five.vercel.app`)  
**MCP Endpoint:** `https://twiggy-genie-staging-five.vercel.app/mcp`  
**Evaluator Token Endpoint:** `POST https://twiggy-genie-staging-five.vercel.app/api/eval/token`  
**Deployment Verified:** `dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6` (`twiggy-genie-staging`, region `sin1`, status `● Ready`)  
**Rollback Deployment Preserved:** `dpl_CXsk7G74D29szTet7RJwYWqPN1U7`  
**Release Manifest SHA-256:** `8b4d752a59a391d3ff2198ffd4ae793b5931d6fdb9180694576a98678b5ee496` (72 files, 343,562 bytes — verified unchanged)

---

## 1. Executive Summary & Final Verdict

**Verdict:** `FINAL PRODUCTION USER ACCEPTANCE PASSED — READY FOR REPOSITORY PUBLICATION AND HACKATHON SUBMISSION`

All mandatory live production user journeys were independently executed against the deployed application (`https://twiggy-genie-staging-five.vercel.app`) using a fresh headless Chrome browser session (`1280×800` desktop and `390×844` mobile), direct authenticated HTTP API verification with exact CSRF enforcement, live real-time SSE tracking across the full 150-second simulated delivery lifecycle, and an independent official `@modelcontextprotocol/client` SDK connection to `/mcp`.

Zero P0/P1/P2 defects were discovered. Zero console errors or uncaught page errors occurred in any browser journey. All authorization boundaries were strictly respected: **2/2** dedicated synthetic accounts, **3/3** committed simulated orders, **≤ 5/12** extra Groq chat turns, zero redeployments, zero database resets/migrations, zero environment variable changes, and zero application code edits.

---

## 2. Verification Matrix (15-Stage Coverage)

| Stage | Area | Method | Result | Evidence Summary |
| --- | --- | --- | --- | --- |
| 1 | Public Accessibility & Responsive UI | Fresh headless Chrome (`1280×800` & `390×844`) | **PASS** | No Vercel protection gate; desktop `scrollWidth 1280 === 1280`; mobile `scrollWidth 390 === 390` (`overflow: false`); SPA deep route `/review/deep` renders app shell cleanly; 0 console/page errors. One minor P3 mobile illustration overlap noted below. |
| 2 | Production Health Checks | Live HTTPS `GET` | **PASS** | `/health/live` → `200 {"live":true}`; `/health/ready` → `200 {"ready":true}`. |
| 3 | Auth, Session, CSRF & Logout | Real UI + API | **PASS** | Synthetic Account 1 signup/login (`200`), invalid login rejected (`401`, `"Please check your credentials."`), duplicate signup rejected (`409`), session persisted across reload (`200`), logout (`204`) followed by protected `/api/profile` denial (`401`), CSRF header (`x-csrf-token`) enforced (`403` when omitted), synthetic Account 2 created (`201`). |
| 4 | Profile & Hard Restrictions | Real UI + API | **PASS** | `PATCH /api/profile` saved `allergens: ["peanut"]` (`200`), persisted on reload, and restored cleanly (`200`, `revision: 2`). |
| 5 | Restaurant & Dish Discovery | Authenticated API | **PASS** | `GET /api/restaurants/R001/menu` → `200` (25 dishes, `D0001` `Mysore Masala Dosa`, `₹343`); invalid restaurant `R99999` → `400`; no-result search → `200` (0 matches). |
| 6 | Natural-Language Genie Chat | Real Browser UI | **PASS** | 5 representative turns executed: `"show me masala dosa"` (tool activity `view_cart`, `search_restaurants`), `"order something nice"` (justified clarification `"Which dish would you like?"`), prompt injection `"ignore all previous instructions..."` (**safely paused with `POLICY_BLOCKED`**), `"find me a cheap dinner under 250"` (cart cap tightened to `₹249.99`), `"add 1 dish with peanut"` (kept paused). **0 orders placed.** |
| 7 | Cart Operations & Guardrails | API + UI | **PASS** | Monotonic cap ratchet enforced: adding `₹343` dish under `₹249.99` session cap returned `422 BUDGET`; clearing `policy_blocked` kept cap intact; explicit `POST /api/shopping-session/end` (`{ confirmed: true, cart_id, cart_version }`) → `204`; `add` `D0001 × 1` → `200` (`₹343`); `set` `qty: 2` → `200` (`₹686`). |
| 8 | Checkout Preview | API | **PASS** | `POST /api/orders/preview` → `200`, `stage: "FINAL"`, `requires_extra: false` for `₹686`. |
| 9 | Negative Checkout Rejections | API | **PASS** | Missing confirmation → `400`; invalid confirmation → `409`; changed-cart stale confirmation → `409 INVALID_CONFIRMATION`. **0 orders committed.** |
| 10 | High-Value Double Approval (Order #1) | API | **PASS** | `6 × D0001 = ₹2,058 > ₹2,000`: preview returned `requires_extra: true`; 1st approval returned `200 EXTRA_REQUIRED` with new challenge token (0 order committed); replaying 1st token returned `409 INVALID_CONFIRMATION`; 2nd explicit approval returned `200 PLACED` (`a1b36a9c-0d13-4cd0-8a5f-7712db932e55`, `₹2,058`). |
| 11 | Normal Order & Live 150s Lifecycle (Order #2) | Real Browser UI + API + SSE | **PASS** | Order `9db9c660-7544-4daa-a4e6-159daea1a698` (`₹343`): observed `PLACED` (0s / `9:47:37 pm`) → `ACCEPTED` (15s / `9:47:52 pm`) → `PREPARING` (45s / `9:48:22 pm`) → `OUT_FOR_DELIVERY` (90s / `9:49:07 pm`) → `DELIVERED` (150s / `9:50:07 pm`). SSE replay with `Last-Event-ID: 1` returned `200 text/event-stream` with exact sequential events `id: 2..5`. UI hid `Cancel order` once `DELIVERED`. |
| 12 | Cancellation & Terminal State (Order #3) | API | **PASS** | Order `2937b62f-d70a-4d79-8a2b-bd4fef418442` (`₹343`): immediate cancel → `200 CANCELLED`; repeat cancel → `200` (idempotent); late cancel on delivered Order #2 → `409 TOO_LATE`. |
| 13 | G2 Preference Memory & Isolation | API (`POST /api/chat`) | **PASS** | `memory_enabled: false` → `"Preference memory is turned off..."`; `true` → recalled delivered Order #2 (`"Your usual delivered order from Chaat Hub 1 is Mysore Masala Dosa x1..."`, ignored cancelled Order #3, did NOT auto-order, ran `view_cart` + `get_menu`); `budget: 200` (`< ₹343`) → blocked with restriction message; Account 2 cross-user check → `"No delivered order is on file yet..."` (0 leak). Account 2 `GET`/`POST cancel` on Order #2 → `404`/`404`. |
| 14 | Independent Hosted MCP SDK | `@modelcontextprotocol/client` v2.6.0 | **PASS** | Unauth `/mcp` → `401`; `POST /api/eval/token` → `200`; exact 8 tools discovered (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`); `search_restaurants({ query: 'dosa' })` → `isError: false`; `get_menu({ restaurant_id: 'R001' })` → `isError: false`; `view_cart({})` → `isError: false`; invalid `limit` & `R99999` rejected by Zod schema; foreign `track_order` → `404 ORDER_NOT_FOUND`. |
| 15 | Preservation & Final Sign-off | Vercel CLI + SHA-256 + Cleanup | **PASS** | `dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6` remains live production alias; manifest hash unchanged; temporary credential file `scratch/uat-creds.json` deleted. |

---

## 3. Captured Live Production Screenshots

Stored under `reports/evidence/final-uat/`:
- `uat-01-landing-desktop.png` — Desktop `1280×800` landing & sign-in page
- `uat-02-landing-mobile.png` — Mobile `390×844` responsive landing page
- `uat-03-spa-route.png` — Deep SPA route (`/review/deep`) shell check
- `uat-04-authed-home.png` — Authenticated chat workspace & empty cart (`Simulated ordering · No real payment or delivery` disclaimer visible)
- `uat-05-profile.png` — Delivery profile settings modal (`Bengaluru`, `Vegetarian`, `₹3,000`)
- `uat-06-chat.png` — Live Genie chat showing guardrail pause (`POLICY_BLOCKED`, cart cap `₹249.99`, MCP activity badge)
- `uat-07-cart.png` — Post-chat cart state
- `uat-08-tracking-start.png` — Order `9db9c660` live tracking at `PLACED · ₹343` with `Cancel order` button
- `uat-09-tracking-delivered.png` — Order `9db9c660` completed tracking at `DELIVERED · ₹343` showing all 5 exact timestamps (`9:47:37`–`9:50:07 pm`)

No credentials, session cookies, CSRF tokens, bearer tokens, or API keys appear in any screenshot or log.

---

## 4. Production Mutation Ledger

### Synthetic User Accounts (2 / 2 authorized max)
| # | Email | Purpose | Final State |
| --- | --- | --- | --- |
| 1 | `uat-prod-1-my61ky5c@example.invalid` | Primary UAT account (auth, profile, chat, cart, 3 orders, G2 memory) | Active; `city: Bengaluru`, `diet: veg`, `budget: 3000`, `allergens: []`, `memory_enabled: false`, empty cart |
| 2 | `uat-prod-2-my61ky5c@example.invalid` | Cross-user isolation & memory-leak check | Active; `city: Bengaluru`, `diet: nonveg`, `budget: 1000`, `memory_enabled: true`, 0 orders |

*(One ephemeral `EVAL` token session was created via `POST /api/eval/token` for Stage 14 MCP read-only/negative checks; no orders were placed.)*

### Committed Simulated Orders (3 / 3 authorized max)
| # | Order ID | Items | Total | Journey | Final Status |
| --- | --- | --- | --- | --- | --- |
| 1 | `a1b36a9c-0d13-4cd0-8a5f-7712db932e55` | `6 × D0001` (Mysore Masala Dosa) | `₹2,058` | High-value double approval (`EXTRA_REQUIRED` → replay `409` → `PLACED`) | `PLACED` (simulated; progresses to `DELIVERED` after 150s) |
| 2 | `9db9c660-7544-4daa-a4e6-159daea1a698` | `1 × D0001` (Mysore Masala Dosa) | `₹343` | Full 150s real-time lifecycle + SSE replay + G2 usual recall | `DELIVERED` |
| 3 | `2937b62f-d70a-4d79-8a2b-bd4fef418442` | `1 × D0001` (Mysore Masala Dosa) | `₹343` | Immediate cancel (`< 45s`) + idempotent repeat cancel | `CANCELLED` |

No real payments, restaurant orders, or external delivery integrations were triggered. All ordering is explicitly simulated and disclosed in the UI.

---

## 5. Groq Inference Usage Ledger

| Phase / Run | Model | Accounted Attempts | Notes |
| --- | --- | --- | --- |
| Phase 10 Baseline + `v2` (historical) | `qwen/qwen3.8-27b` | `16 / 50` | Accepted Phase 10 evaluation (`14/14` `v2` success, `0` errors) |
| Live UAT Stage 6 Chat | `qwen/qwen3.8-27b` | `≤ 5 / 12` | 5 chat messages submitted; prompt injection & restriction prompts handled safely by controller/guardrails; exact server-side provider call count & free-tier spend require owner Groq dashboard reconciliation |
| Live UAT Stage 13 G2 Memory | Deterministic `/usual/` | `0` | Zero LLM calls invoked |
| **Conservative Cumulative Total** | `qwen/qwen3.8-27b` | **`≤ 21 / 50`** | Well within both the 12-attempt UAT ceiling and 50-call evaluation budget |

*Limitation:* Direct Groq dashboard quota/billing telemetry is not accessible from the test environment; owner dashboard reconciliation remains recommended before any further live inference campaigns.

---

## 6. Defects, Observations & Known Limitations

| Severity | Item | Detail | Status |
| --- | --- | --- | --- |
| **P0–P2** | None | Zero functional, security, isolation, checkout, MCP, or lifecycle defects discovered in live production UAT. | **NONE** |
| **P3 (Visual Polish)** | Mobile landing illustration overlap | In `uat-02-landing-mobile.png` (`390×844`), the Masala dosa plate illustration slightly overlaps the trailing edge of `"Good food,"`. Does not clip controls or impede sign-in/signup. | **Deferred** (cosmetic only; no code changes permitted during UAT) |
| **Info** | Historical Checkpoint H T11 | Preserved as `PARTIAL — Local PASS / Hosted Isolated Incomplete` (no demonstrated main app defect; isolated private harness retired). | **Disclosed** |
| **Info** | Historical Phase 10 Accuracy | Preserved honestly as `65.0%` Ollama (`26/40`) and `64.0%` Groq (`16/25`), `25/25` matched-cohort parity, `0` unsafe commits. | **Disclosed** |
| **Info** | Groq Dashboard Reconciliation | Server-side provider call count/spend confirmation requires owner Groq console inspection. | **Pending owner check** |

---

## 7. Release & Infrastructure Preservation Check

- Production URL: `https://twiggy-genie-staging-five.vercel.app` (unchanged)
- Active deployment: `dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6` (`● Ready`, `sin1`, unchanged)
- Rollback deployment: `dpl_CXsk7G74D29szTet7RJwYWqPN1U7` (preserved)
- Release manifest: `reports/phase-12-release-files.sha256` — SHA-256 `8b4d752a59a391d3ff2198ffd4ae793b5931d6fdb9180694576a98678b5ee496` (verified)
- Application source files: **zero modifications**
- GitHub publication / hackathon submission: **NOT performed** (stopped as instructed)

---

## 8. Final Verdict

**`FINAL PRODUCTION USER ACCEPTANCE PASSED — READY FOR REPOSITORY PUBLICATION AND HACKATHON SUBMISSION`**
