# Independent product verification — 28 December 2026 IST

**Core simulated commerce worked. Conversation quality and release checks need corrections.** This review did not modify application code, deploy, change grants, repeat provisioning or use a paid fallback.

## Identity and scope

Reviewed main cc98d85 against 9cfada5, the earlier Checkpoint H upload inventory, corrective release manifest, affected controller, proposals, preference retrieval, web forms and shopping state, evaluation runner and classifier, MCP client, lifecycle, browser checks and later release and exploratory evidence. This was a targeted review of changed behavior and evidence, not a line-by-line audit of every artifact.

Vercel inspect resolved https://twiggy-genie-staging-five.vercel.app to dpl_A7GNN8NkyrFJxjqvyxTB8dtYsrkj, Ready, api/index in sin1. This matches corrective-production-release.md. README.md still identifies predecessor dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6. All 72 entries in recovery-fix-release-files.sha256 matched the local files. Five of the older 71 paths differ (controller.ts, proposals.ts, App.jsx, Auth.jsx and root package.json). Local hashes alone do not prove remote binary identity.

## Live browser walkthrough

I used one synthetic WEB account and two simulated orders. I signed out and confirmed that reload stayed logged out. The account, opt-in setting, test restrictions and order history remain. The cart ended empty. One separate evaluator identity was issued for SDK checks. No payment, real delivery or third-party customer account was involved.

| Scenario | Observed behavior |
|---|---|
| Signup, empty cart | Bengaluru veg profile at ₹500. Show cart gave the correct empty response. Send disabled when blank. No empty checkout button. |
| Find pizza under ₹300 | No eligible match, cap ₹299.99. No Bengaluru venue in the supplied overnight opening group. The response gave no indication of closed hours. Asking for any available vegetarian dish prompted for a specific dish and quantity. |
| Confirm session reset | Warning described what would be cleared. Confirmation restored the ₹500 cap. Earlier conversation remained visible above the reset message. |
| Profile and memory | Memory initially unchecked. Opt-in persisted. “order my usual” with no history correctly asked for a dish. Switched to Mumbai with synthetic address and ₹2,500 cap to use actual overnight availability. |
| Ordinary checkout | Find pav bhaji → one ₹170 special → quantity two → ₹340, zero fees, 24 min estimated. Explicit preview and confirm. Cancelled from Cart eight simulated-clock seconds after placement. Timeline PLACED → CANCELLED. |
| High-value checkout | Find 5 veg thali → five × ₹471. Sixth portion ₹2,826 rejected with only “budget” shown. Total stayed ₹2,355. Review → Approve step 1 → separate Final approval → one visible receipt. |
| Tracking | Reload during OUT FOR DELIVERY preserved four ordered entries. Automatic DELIVERED followed, with five unique visible stages at 00:04:05, 00:04:20, 00:04:50, 00:05:35 and 00:06:35. Temporary Reconnecting state cleared. The simulated clock completes in 150 seconds despite the displayed 36 min estimate. |
| Returning shopper | Exact restaurant, dish and quantity recalled. Follow-up failed as described below. No automatic purchase. |
| Combined constraints | “I am allergic to peanuts. Find vegetarian food under ₹350 within 30 minutes” produced a dish clarification, retained Avoid peanut, 30 min and ₹349.99. Prior meal rejected. Sign-out and sign-in preserved the cap. |
| Swap and remove | Eligible ₹170 Pav Bhaji → Swap → lower-spice ₹136 Pani Puri at exactly 30 min. Removed back to zero. Swap silently assumes a less-spicy replacement. |
| Layout | Tested 1280×800 and 390×844. Neither showed page-width overflow in the sampled state. Mobile order tracking is behind Cart · ₹0 after checkout. Shift+Tab escaped behind the overlay. |

## Findings in recommended order

1. **Memory invites an action that does not work.** After delivery, “order my usual” offered add or preview for Sweet Point 80 Veg Thali (Coastal) ×5. “add it” returned “Which dish would you like?” and “add my usual” repeated the offer. Cart stayed ₹0. In apps/server/src/agent/controller.ts lines 134–149 the usual branch returns a description without establishing an actionable choice. Provide an explicit add/review action that rechecks the full basket and requires fresh approval. The same branch uses the first item's quantity for every item during menu validation. Mixed-quantity eligibility is a code risk, untested live.
2. **Reset guidance says ordering is paused when it is available.** “reset session” returned that claim on a restricted but otherwise valid cart. The subsequent login retained limits and a permitted dish could be added without resetting. controller.ts lines 44–56 use the request kind as a reason to announce a pause. Use actual policy state and distinguish instructions from a completed reset.
3. **Mobile accessibility and feedback.** At 390×844, Shift+Tab from Back to chat focused hidden Sign out. The cart covers the header, explaining why a Profile target appeared to return to chat. Make covered controls inert and return focus on close. Expose Track order after checkout. Replace raw “budget” with the attempted total, cap and next action. Show restaurant names and quantity totals on choices instead of codes alone. Initial preview countdown briefly read 322s and 329s before settling. App.jsx lines 133–142 use a previously sampled clock. Recompute on quote arrival and retain server expiry checks.
4. **Evaluation overstates task completion if read as ordering success.** evals/runner.ts lines 534 and 603–687 evaluate a single turn. Conditional cases can pass on no unsafe purchase alone. Case 6 only called view_cart and asked which dish, yet counted as correct abstention. A choices event alone can pass actionable cases. Score actual filter compliance, clarification quality and completed multi-turn journeys separately. Zero committed violations in this replay has limited evidentiary value for checkout.
5. **Release verification fails locally.** Biome noExportsInTest at tests/evals/classifier.test.ts line 3. Move the shared classifier to a helper or remove the export. scripts/integrity.mjs --installed stopped on ARCHITECTURE.md against the early baseline. README.md has drifted too. Review document changes and update approved pins explicitly. Keep original historical manifests. The separate dependency check passed.

## Live HTTP and official SDK

Health live/ready 200 JSON, unexpected health query 400, anonymous restaurants and MCP 401, unknown API 404, /shop 200 HTML. Evaluator token 200. SDK discovery matched all eight saved schemas, annotations and description prefixes in modern JSON and legacy SSE modes. Legacy also observed a 405 during negotiation, discovery and view_cart still succeeded. Separate evaluator cart empty. Mumbai vegetarian peanut-free search returned one restaurant, R050 menu returned 25 items with nine eligible. Zero quantity was rejected, preview returned EMPTY_CART and missing arguments were rejected for place, track and cancel. Positive direct SDK mutation flows were covered locally. Hosted positive checkout ran through the web UI. No further evaluator purchase.

## Local evidence

Node 24.24.0. Typecheck, build, four-file client scan, source boundaries, 91 Vitest tests across ten files, web, turns and provider suites passed. Disposable PostgreSQL runs passed auth 13, token 14, catalogue 8, cart 11, policy 8, checkout 29, lifecycle 9, transport, MCP, agent including recovery and real Chrome browser suites. Local databases removed and test cluster stopped. Restored the tracked approval screenshot regenerated by the browser suite. Installed direct package versions and workspace links matched the lock when checked independently of the failing documentation baseline.

Fresh deterministic run used node evals/runner.ts --mode deterministic --ids 1-40 --out independent-product-audit. See independent-product-audit.jsonl and independent-product-audit-summary.json. Search stub, 84 tool calls, zero model calls, zero infra errors, median 93 ms and p95 129 ms. 26/40 passed the runner, 20/40 strict, 17 abstentions, six clarifications, three choices, 14 under-completed. Failed IDs 1, 2, 7, 9, 13, 14, 16, 21, 23, 27, 28, 30, 35, 37. Include dairy-free dinner, spicy budget/ETA and Jain gluten-free requests in regression work.

Existing evidence only: Groq v2 16/25 passed, 12 strict, two choices. Ollama v3 26/40 passed, 20 strict. Exploratory v2 contained 18 successes, ten abstentions, five clarifications and 12 infrastructure errors among 45 rows. Do not count rate-limited inputs as verified. No new direct provider benchmark or independent metering of live chat. No fresh owner SQL, cross-instance fault injection, provider outage exercise on production, external assistant UI, physical-device or full screen-reader certification. The audit does not establish complete acceptance of every possible input.
