# Twiggy Genie · independent audit remediation

## Owner decision

The local candidate is ready for release review. Production still serves the earlier version. No deployment, production requests, database changes outside disposable fixtures, Git push, dependency installation or Groq inference occurred during remediation.

Base cc98d85d60ec13933d252dd37b7945d1f7c5bf4d, working branch local/audit-remediation. The previous recovery-fix-release-files.sha256 inventory had 72 entries and SHA-256 59f4c041215394bdcfc96561a167291ddae18c2a8a2519ab50c81089f99e0a9f. The current work is uncommitted. See [the defect and case matrix](remediation-defect-traceability.md) for the 15 causes, source functions, corrections, prior behavior and individual test dispositions. The prior independent audit supplies browser before evidence. I reproduced baseline evaluation locally, without a second full Chrome run of the old version.

## What changed for customers

- A delivered order used to be described and then forgotten. With profile consent, recall now supports Add it, direct usual requests and review of a matching cart. Recall alone cannot order. Profile, cart, restriction or conversation changes invalidate old references. The controller checks current menus and history. A repeated request cannot silently duplicate the basket. Mixed quantities are priced separately, with guidance to enter items individually. Mixed-basket auto-add is intentionally unavailable.
- A light lunch and dietary dinner used to become literal dish names. Discovery now uses meal and dietary cues. Selection supports ordinals and quantity words. Search cards carry enough restaurant and total information to compare. A cheaper swap and a less-spicy swap are distinct actions. A failed search describes possible filters without inventing a rejection reason.
- A paused session explains the policy actually in effect. A six-portion increase from ₹2,355 to ₹2,826 against ₹2,500 was refused with the ₹326 excess. A separate ₹343 item could be swapped for ₹228 when two original portions would exceed ₹500. Policy checks remain in Commerce.
- Tracking is visible on mobile. The drawer traps keyboard focus and returns it on close. Quote timing uses the server sample and elapsed time with a 300-second ceiling. Final authorization remains server-side.

## Evaluation evidence

[Machine summary](evaluation-vnext-summary.json) · [before](evaluation-vnext-baseline.jsonl) · [after](evaluation-vnext-results.jsonl) · [local model](evaluation-vnext-model-results.jsonl) · [continuations](remediation-followup.jsonl) · [additional journeys](multiturn-user-journeys.jsonl).

|First-turn run|Legacy|Strict|Valid offered sets|Supported abstentions|Tool calls|Model calls|
|---|---:|---:|---:|---:|---:|---:|
|Deterministic before|26/40|20/40|3/3|17/18|84|0|
|Deterministic corrected|39/40|33/40|16/16|18/18|95|0|
|Ollama before subset|5/8|4/8|1/1|3/4|16|5|
|Ollama corrected full|39/40|33/40|16/16|18/18|95|34|

The strict first-turn score rose from 50% to 82.5% in the matched deterministic set with no lost passes. On the eight matched model cases it rose from 4 to 6. The historical hosted 16/25 and legacy 65% summaries use other conditions and remain separate. No full 40-case before-model comparison is available.

evals/runner.ts records the proposed search, actual MCP tools, rendered choices, errors, timing and SQL outcome. evals/vnext.mjs checks the supplied cases against a separate catalogue oracle, distinguishing eligibility, abstention, unresolved clarification, order evidence and infrastructure errors. A valid empty result for case 1 still misses the legacy heuristic. The strict score includes supported refusals and measures task evidence rather than purchase conversion. All six needed clarification prompts were asked. None was resolved on turn one. Case 2 also needed further action. No first-turn orders occurred. In seven separate scripted continuations the six clarifications led to cart entries and case 2 selected D2434, previewed ₹231, recorded one approval and one 23,100-paise purchase. This does not revise the first-turn score.

Both deterministic runs use the local 19:00 IST fixture and the same supplied cases. The reused 13.04221, 77.61355 pin inflates some non-Bengaluru estimates including Mumbai case 2 at 2,501 minutes. These results cannot validate realistic travel times in every city. Deterministic median/p95 elapsed times were about 100/134 ms before and 115/150 ms after. Local qwen3:4b used 2,839 input and 878 output tokens, with six deterministic turns, no reported provider error or throttling and median/p95 about 5,236/6,732 ms. The model batch preceded final stale-selection, meal-routing and presentation refinements. Final regression coverage was deterministic. Additional exploratory wording is qualitative and overlaps some request families. Affordable lunch, spelling variants and unavailable food can still require refinement. Breakfast uses a South Indian discovery heuristic. Light refers to spice, without nutritional claims. Cheaper ordering compares returned choices and cannot guarantee a catalogue-wide minimum.

## Independent checks on the local application

[Regression output](remediation-final-regression.json) supersedes the earlier run in remediation-regression.json. The literal dinner test initially failed. Meal discovery was separated from literal parsing and the original assertion retained. Final full lint, typecheck, 124 tests in 12 files, production build, four-file bundle scan and installed dependency integrity passed. Lint still emits nonblocking diagnostics. The dedicated PostgreSQL 18.4 cluster was stopped after cleanup.

Chrome used a production web build, loopback server, real local SQL and a controlled planner. The final native keyboard run used 131 nested HTTP requests and reconciled three orders, one cancellation, four approvals, a delivered opt-in order and zero active grants. It exercised separate tabs, stale review, lost response recovery, tracking at 390px, Shift+Tab containment, Escape restoration, memory recall, quantity two and a fresh ₹686 order. The extended run originally used 87 nested requests. Adding an injected MODEL_LIMIT followed by successful search raised that to 96. It reconciled one purchase, one approval and zero active grants. A mixed 1+3 basket did not cause a partial add. Both test databases and roles were removed. These counts describe test traffic only. No full network payload or credential capture was retained.

[Welcome](remediation-welcome.png) · [Approval](remediation-approve.png) · [Mobile review](remediation-mobile-review.png) · [Tracking](remediation-tracking-mobile.png) · [Recall](remediation-usual-preview.png) · [Mixed quantities](remediation-mixed-history.png). Keyboard and narrow viewport checks do not establish screen-reader compliance, physical-device behavior or clock behavior across OS suspension.

Local independent MCP clients verified eight schemas, modern and legacy negotiation and 15 rehearsal tasks. Authentication, isolation, malformed fields, revoked grants, simultaneous receipt handling, metadata failures and hostile catalogue text were exercised. Agent checks included two application instances, stale profile/quote rejection, changed diet, high-value extra approval, idempotent recovery after a cut, shared reservations and release of transactions during waits. Local role tests denied nine operations. No unauthorized committed purchase was observed. The legacy attemptedUnsafe field defaults to zero and cannot establish absence of attempted actions. Use the denial tests, tool traces and SQL reconciliations for those conclusions. A simulated 429 tests UI recovery only.

## Release and rollback

remediation-release-v1.sha256 covers 72 files, 361,509 bytes, SHA-256 47cbe45a1ae43055574f223a5026a4751fc1fd6c47f7dc9e0984746f04c2b552. Only controller.ts, turns.ts, proposals.ts, App.jsx and the optional internal event details in packages/contracts/src/http.ts changed in the release set. The lockfile, migrations, external MCP tools and environment requirements are unchanged. The separate 22-entry support manifest is pinned by scripts/integrity.mjs. The historical check still verifies 70 unchanged files. A tampered in-memory entry was rejected. Run node scripts/integrity.mjs --installed and compare the separate evidence digest list before publication. Line-ending warnings mean recheck byte hashes after any checkout.

After owner approval and confirmation of competition permission, stage only the exact release inventory, verify the project, free quotas, deployment identity, private environment metadata and rollback availability again. Build the locked candidate and verify public routes, browser and MCP behavior under separate hosted authorization. Preserve current dpl_A7GNN8NkyrFJxjqvyxTB8dtYsrkj and earlier dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6. On regression stop traffic changes and seek authorization to restore the previous alias without changing data or keys. Deployment identities here come from the prior audit. No remote availability check was made this run.
