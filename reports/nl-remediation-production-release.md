# Twiggy Genie — Natural-Language Remediation Publication & Hosted Verification Report

**Date:** 2026-12-28 (IST)  
**Verdict:** `NATURAL-LANGUAGE CORRECTIVE RELEASE PUBLISHED — GITHUB SYNCHRONIZED — BASIC HOSTED SMOKE PASSED (AUTHENTICATED & GROQ CHECKS DEFERRED)`

---

## 1. Release Identity & Deployment Trigger

- **Organizer permission status:** Authorized by owner; post-submission competition permission remains owner responsibility.
- **Branch / Base commit:** `local/nl-remediation` fast-forwarded to `main` from `c8c8f220730c741709b3db99551b7da313c310a0`.
- **Published GitHub commit:** **`b602fe60e792b80c63f23f7de77410f2e35885cd`** (`b602fe6`) — `fix: improve natural-language intent routing and conversational reliability` (`34` explicitly staged files, `+2252 / -78`, staged secret scan `0` hits).
- **Public repository:** `https://github.com/23ad079-netizen/twiggy-genie` (`main`).
- **Deployment mechanism:** Manual Vercel CLI single trigger (GitHub auto-deploy not connected).
- **New active production deployment:** **`dpl_vaWMQ5i6EVhqqTXdgqpspoP8mZd7`**
  - Deployment-specific URL: `https://twiggy-genie-staging-430liaz7p-23ad079.vercel.app`
  - Permanent production URL: **`https://twiggy-genie-staging-five.vercel.app`**
  - Project / region / runtime: `twiggy-genie-staging` (Hobby), `sin1`, Node `24.x`, `30 s` function limit
  - Build duration: `19.3 s` (`uploading 2.6 s`, `queued 1.9 s`, `building 19.3 s`, `aliasing 2 ms`) — **`READY`**
- **MCP Endpoint:** `https://twiggy-genie-staging-five.vercel.app/mcp`
- **Evaluator Token Endpoint:** `POST /api/eval/token`
- **Rollback deployments preserved (untouched):**
  - Primary rollback: **`dpl_EgXX3o2WHMMqxDzL7YmwFprUqT5e`**
  - Earlier rollbacks: **`dpl_A7GNN8NkyrFJxjqvyxTB8dtYsrkj`**, **`dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6`**

---

## 2. Manifest Reconciliation & Explanation of All 6 Changed Application Hashes

- **Manifest:** `reports/nl-remediation-release.sha256` (`72` files, **`373,113`** bytes, SHA-256 `d102985c2226b5541ddcb11d2789ca0ee83b57063e1154290bd57fe0d9c9ef21`, **`0` mismatches**)
- **Support manifest:** `reports/nl-remediation-support.sha256` (`27` files, verified by `node scripts/integrity.mjs --installed` exit `0`)

| File | Hash Change (`remediation-release-v1` → `nl-remediation`) | Classification |
| --- | --- | --- |
| `apps/server/src/agent/controller.ts` | `27a8d4e3` → `c94d595c` | **Semantic** (`+303` lines: discovery, reference resolution, recall, swap/edit feedback) |
| `apps/server/src/agent/proposals.ts` | `be52d0c4` → `21ba57e2` | **Semantic** (`+40` lines: framing normalization, plurals, venue/cuisine/meal/qty cues) |
| `apps/server/src/agent/providers.ts` | `f2f0469f` → `b3f410eb` | **Semantic** (`+16` lines: grounded structured discovery proposals) |
| `apps/web/src/App.jsx` | `05a3db96` → `7f64de8c` | **Semantic** (`4` lines: distinguishes rate limiting from inference unavailability) |
| `apps/server/src/agent/turns.ts` | `43fa61a2` → `81e9b949` | **CRLF/LF only** (`git diff c8c8f22 -- apps/server/src/agent/turns.ts` is empty) |
| `packages/contracts/src/http.ts` | `d96a7bbe` → `ceef79d3` | **CRLF/LF only** (`git diff c8c8f22 -- packages/contracts/src/http.ts` is empty) |

Zero external contract, schema, migration, dependency, or environment-variable changes.

---

## 3. Local Verification Gates Executed

| Command | Exit | Result |
| --- | ---: | --- |
| `npm run typecheck` | `0` | PASS |
| `npm run build` | `0` | PASS (4 workspaces, Vite `311 ms`, bundle scan 4 files) |
| `npx vitest run` | `0` | **`137/137` PASS** across 13 files (`vnext.test.js` 22, `nl.test.ts` 13, `discovery.test.ts` 11, etc.) |
| `npm run test:turns` | `0` | **`4/4` PASS** |
| `npm run test:providers` | `0` | **`3/3` PASS** |
| `node scripts/integrity.mjs --installed` | `0` | PASS (`NL inventories verified 72 27`, tamper rejected, lock matches) |

*(Prior accepted NL remediation evidence retained in `reports/nl-remediation-final-acceptance.md`: paired incorrect clarifications `7 → 0`, false policy blocks `1 → 0`, planner invocations `10 → 0`, held-out `32/32`, connected `27/27`, strict deterministic `33/40`, Ollama `33/40`, MCP rehearsal `15/15`, 19/19 regression commands, 0 unauthorized commits. Do not represent held-out/connected runs as 100% real-LLM campaigns — they used 6 and 1 actual local calls respectively.)*

---

## 4. Bounded Hosted Verification (`11 / 40` Requests Used)

| Check | Status | Result |
| --- | --- | --- |
| `GET /health/live` | **PASS** | `200 {"live":true}` |
| `GET /health/ready` | **PASS** | `200 {"ready":true}` |
| Anonymous `GET /api/profile` | **PASS** | `401` |
| Anonymous `POST /mcp` | **PASS** | `401` |
| `POST /api/eval/token` `{}` validation | **PASS** | `400` (no user minted) |
| Desktop landing (`1280×800`) | **PASS** | `sw=1280, iw=1280` (`reports/evidence/nl-remediation-prod/01-landing-desktop.png`) |
| Mobile landing (`390×844`) | **PASS** | `sw=390, iw=390` (`reports/evidence/nl-remediation-prod/02-landing-mobile.png`) |
| Console / page errors / unexpected 4xx/5xx | **PASS** | `0 / 0 / 0` |
| **Tests 1–6 (authenticated customer flows)** | **DEFERRED** | No existing synthetic customer session supplied; per preservation rules, `0` new production accounts and `0` new orders were created. Covered locally in `reports/nl-remediation-final-acceptance.md`. |
| **Test 7 (live Groq flexible discovery)** | **DEFERRED** | No separate Groq quota authorization; `0` Groq calls consumed. |

---

## 5. Security, Preservation & Remaining Limitations

- **Staged secret scan:** `0` hits (`SECRET_EXIT=1`). Zero raw datasets, private eval rows, or credentials published.
- **Production mutations:** `0` new accounts, `0` new orders, `0` Groq calls, `0` schema/env/provider changes, `0` paid services.
- **Limitations preserved:** Seven incomplete strict first-turn cases (`4, 11, 18, 25, 32, 39` clarification; `2` selection+approval), curated held-out sample size, missing sweetness/nutrition attributes, bounded venue-only menu reads (up to 3), historical Groq benchmark (`16/25 = 64%`) remains separate, non-blocking lint warnings (`12` warnings, `218` infos), and deferred authenticated/Groq hosted spot-checks.

---

## 6. Owner Handoff & Spot-Check Guide

1. Open `https://twiggy-genie-staging-five.vercel.app` in incognito (active deployment `dpl_vaWMQ5i6EVhqqTXdgqpspoP8mZd7`).
2. Confirm `https://github.com/23ad079-netizen/twiggy-genie` shows commit `b602fe6`.
3. Optionally sign into your own synthetic test account when Bengaluru restaurants are open and spot-check: `Find dosa` → `Find a restaurant named Unknown Test Kitchen 987` → `Make it two` → `Swap this for something less spicy` → `Review order` (stop before placing).
4. Keep Vercel Hobby, Neon Free, and `GROQ_API_KEY` active through **31 January 2027**.
