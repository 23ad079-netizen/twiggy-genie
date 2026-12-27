# Twiggy Genie — Corrective Production Release & GitHub Sync Report

**Date:** 2026-12-27 (IST)  
**Verdict:** `CORRECTIVE RELEASE DEPLOYED AND VERIFIED — GITHUB SYNCHRONIZED`

---

## 1. Release & Deployment Summary

- **Owner authorization:** Authorized corrective production deployment, GitHub synchronization, and bounded live verification (post-submission competition permission acknowledged as owner responsibility).
- **Previous production deployment (preserved for instant rollback):** `dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6`
- **Earlier rollback deployment (preserved):** `dpl_CXsk7G74D29szTet7RJwYWqPN1U7`
- **New active production deployment:** **`dpl_A7GNN8NkyrFJxjqvyxTB8dtYsrkj`**
  - Generated URL: `https://twiggy-genie-staging-mdubw0ke9-23ad079.vercel.app`
  - Production alias: `https://twiggy-genie-staging-five.vercel.app`
  - Vercel project: `twiggy-genie-staging` (`sin1`, Hobby, Node `24.x`)
  - Build result: **`READY`** (`uploading 2.7 s`, `queued 2.0 s`, `building 19.4 s`, `aliasing 14 ms`)
- **Frozen release manifest:** `reports/recovery-fix-release-files.sha256` (`72` files, SHA-256 `59f4c041215394bdcfc96561a167291ddae18c2a8a2519ab50c81089f99e0a9f`, `MISMATCHES=0`)
- **Frontend bundle check:** `Start new shopping session` (`True`) and `memory_enabled` (`True`) both confirmed present in built bundle.
- **Database migrations / schema / env changes:** **None.**

---

## 2. Bounded Hosted Verification Results (All PASS)

| Check | Result | Evidence |
| --- | --- | --- |
| `GET /health/live` & `/health/ready` | **PASS** | `200 {"live":true}`, `200 {"ready":true}` |
| Browser console & page errors | **PASS** | `0` console errors, `0` uncaught page errors |
| Shopping-session recovery (live Chrome) | **PASS** | `Start new shopping session` visible on `POLICY_BLOCKED`; **Cancel** caused zero mutation; **Confirm new session** cleared `POLICY_BLOCKED`, restored `max_total: 1000`, preserved `allergens: ["peanut"]`, persisted after refresh |
| Preference memory control (live Chrome) | **PASS** | Checkbox present in Profile Settings; default `false` → enabled `true` → persisted across refresh → disabled `false` |
| Independent MCP SDK (`@modelcontextprotocol/client` v2.6.0) | **PASS** | Unauth `/mcp` → `401`; `POST /api/eval/token` → `200`; exact `8` tools; `get_menu R001` → `isError: false`; foreign `track_order` → denied |
| Additional Groq inference consumed | **0** | Skipped to preserve evaluator quota |
| Additional production orders created | **0** | Zero unnecessary order mutations |
| Disposable account created | `1` | `corr-prod-my667062@example.invalid` (0 orders, clean recovered cart, `memory_enabled: false`) |

Live screenshots saved under `reports/evidence/corrective-prod/`:
- `01-prod-paused.png`
- `02-prod-recovered.png`
- `03-prod-memory-checkbox.png`

---

## 3. GitHub Synchronization

- **Public repository URL:** `https://github.com/23ad079-netizen/twiggy-genie`
- **Previous commit:** `9cfada530e3176cb8a7f426cb0417cc5dcd76e3a`
- **Corrective commit:** pushed cleanly to `main` (no force push, staged secret scan `0` hits, zero raw dataset files or secrets staged).
- **Changed application/test files:**
  - `apps/server/src/agent/proposals.ts`
  - `apps/server/src/agent/controller.ts`
  - `apps/web/src/App.jsx`
  - `apps/web/src/Auth.jsx`
  - `tests/agent/recovery.test.ts`
  - `tests/evals/classifier.test.ts`

---

## 4. Rollback Procedure

If any issue is discovered, instantly re-alias production in Vercel back to preserved deployment **`dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6`** (no DB rollback required since zero schema/migration changes were made).

---

## 5. Remaining Documented Limitations

- Deferred P3 cosmetic/optional items: `EXPL-002` (cart rail scroll fold at `1280×800`), `EXPL-003` (mobile `390×844` landing plate illustration overlap), `EXPL-004` (`POST /api/mcp-token` has no UI button).
- Historical disclosures preserved: Checkpoint H conditionally closed (`249/300`, T11 `PARTIAL — Local PASS / Hosted Isolated Incomplete`), Phase 10 metrics (`65.0%` Ollama / `64.0%` Groq, `0` unsafe commits), simulated G3 delivery, non-fatal `TS2688` packaging warning, Groq dashboard billing reconciliation pending.

---

## 6. Owner Manual Spot-Check Steps

1. Open `https://twiggy-genie-staging-five.vercel.app` in incognito.
2. Sign in (or create an account) → open **Profile** → confirm **Remember my usual delivered order (opt-in preference memory)** checkbox is visible.
3. Confirm **Start new shopping session** appears in the cart panel once a cart/session exists and asks for inline confirmation before resetting.
4. Keep Vercel Hobby, Neon Free, and `GROQ_API_KEY` active through **31 January 2027**.
