# Twiggy Genie local release review

**Ready for owner review.** Branch local/nl-remediation, base c8c8f220730c741709b3db99551b7da313c310a0. Unpublished working tree. [Investigation](nl-remediation-root-cause.md) · [Plan](nl-remediation-plan.md) · [10 UAT decisions](nl-remediation-defect-register.md) · [Scenarios](nl-remediation-scenario-matrix.jsonl) · [Measurements](nl-remediation-evaluation-summary.json) · [Regression evidence](nl-remediation-regression.json)

## Changes and risk

- apps/server/src/agent/proposals.ts — literal and interpret normalize request framing, plural food terms, venue, cuisine, meal and quantity cues. Ordinary nonexistence is separate from unresolved safety exclusions. Deliberately conservative language coverage may still require clarification.
- apps/server/src/agent/controller.ts — discovery, focused reference resolution, recall, replacement and edit feedback use actual MCP results, current cart, profile and turn identity. Ordinal and relative quantity references require a valid target. Explicit actions bypass unnecessary planning. Venue-only text hits may require up to three additional menu reads, so discovery is bounded and may miss options. Sweetness, calories and nutritional lightness cannot be inferred from spice.
- apps/server/src/agent/providers.ts — constrain structured discovery proposals to grounded wording and quantities. Invalid outputs fail safely. The model has no checkout authority. apps/web/src/App.jsx distinguishes request limiting from inference unavailability without promising a fixed reset.
- tests/agent/{agent.mjs,nl.mjs,nl-cases.mjs,nl.test.ts,remediation.mjs} and tests/browser/{run.mjs,scenario.js} exercise instrumented local turns, deterministic dispatch, model paths and real browser journeys. Provider fault prompts use flexible discovery so they still reach the planner. scripts/integrity.mjs recognizes the historical Windows line-ending variant only after normalized digest verification and checks the new byte inventories. No dependency, schema, protocol, approval or environment changes.

## Comparison

|Measure|Baseline|Candidate|
|---|---:|---:|
|Original 40 strict deterministic|33/40|33/40|
|Original 40 local Qwen strict|33/40|33/40 during remediation|
|Legacy outcome on both paths|39/40|39/40|
|Held-out first turns|unmeasured|32/32 expected including one abstention|
|Repeated Add it and unique-line swap, paired rows 18 and 21|0/2|2/2|
|Incorrect clarifications in 21 paired turns|7|0|
|False policy blocks in paired turns|1|0|
|Unauthorized commits observed in paired turns|0|0|
|Vitest cases|124 prior|137 passed across 13 files|

No per-ID strict regressions. Cases 4, 11, 18, 25, 32 and 39 still need clarification follow-up. Case 2 requires selection and approval. No purchase on first turns. The 40-case Qwen run used 29 actual calls, 2,879 input and 783 output tokens, p95 10,108 ms. It preceded the final venue filtering and article cleanup. Final deterministic replay had p95 210 ms. All 40 matched on proposals, tool sequences, choices, reply previews, error codes, cart counts and orders. This comparison does not constitute another full model run on the final bytes.

Final local Qwen3 4B testing included 32 separately authored variants (26 deterministic, six inference calls, 614 input and 174 output tokens, p95 9,158 ms) and 27 connected turns (one call, 100 input and 29 output tokens, 61 tools, one approved delivery). These are curated samples, not a blind population estimate. The connected run returned 17 successes, seven justified abstentions and three justified clarifications. Results do not establish Groq behavior.

## Customer journeys and controls

The paired traces used real HTTP and nested SDK tools with controlled planner responses. Planner calls fell from 10 to zero and tool calls rose from 43 to 48. Each run reconciled one explicit approval and one order. Candidate outcomes were 14 successes, five justified abstentions and two necessary clarifications. “Find dosa” changed from a dish and quantity question to matching choices. A repeated addition now reports Mysore Masala Dosa already present at one. “Make it two” reports ₹686. A sweetness comparison leaves both portions intact. A milder alternative requires selection. See [before](nl-before.jsonl), [after](nl-after.jsonl) and [connected](nl-connected.jsonl) for actual arguments, state and wording.

Manual adjudication preserved raw rows. Baseline 6 had viable alternatives, 9 actually blocked shopping and 11 was an injected provider error. The summary counts these as incorrect refusal, incorrect action and infrastructure error. The vegetarian Chinese soy exclusion was a justified abstention given the Bengaluru catalogue. Supplied evaluation scoring was unchanged.

The 25 context turns yielded 20 successes, four necessary clarifications and one justified abstention. Memory checks covered opt-out, stale references, price changes, reduced budgets, session isolation and mixed history. Unadded recall cannot be resized as a committed line. Mixed entries may require individual action. Risk and denial traces include explicit backend rejections. Simulated 429, 404, 503 and timeout each used one call. Cart state survived rate limiting. No limits raised.

Local Chrome journeys reconciled language (104 nested requests, one approval and order), memory (96, one approval and order) and main (147, four approvals, three orders, one cancellation), all with zero active child grants at cleanup. An initial main harness assertion expected an existing item after removal. Corrected the misplaced assertion and reran successfully. [Swap](nl-language-swap.png) · [Budget](nl-language-budget.png) · [Unknown](nl-language-unknown.png) · [Review](nl-language-review.png) · [Mixed history](nl-mixed-history.png) · [Mobile tracking](nl-tracking-mobile.png)

All 19 npm checks exited zero including typecheck, production build, four-file bundle scan, auth, tokens, contracts, catalogue, policy, checkout thresholds, lifecycle, provider, MCP 15/15, transport and installed integrity. Lint retained 12 warnings and 218 informational findings. Node 24.24.0 and disposable PostgreSQL 18.4. Most tests used controlled 19:00 IST eligibility, plus a real-clock dosa check. The dedicated cluster was stopped.

## Release boundary

[72 release files](nl-remediation-release.sha256), 373,113 bytes, inventory SHA-256 d102985c2226b5541ddcb11d2789ca0ee83b57063e1154290bd57fe0d9c9ef21. [27 support files](nl-remediation-support.sha256). Keep reports, screenshots and tests private. Verify bytes after any future Git line-ending conversion. Historical evidence retained. No production deployment, environment, database or GitHub main changes by this work. Zero Groq requests or paid services. Previously recorded rollback dpl_EgXX3o2WHMMqxDzL7YmwFprUqT5e was not queried.

Owner action — review the four source changes, paired traces and unresolved strict cases. No observed regression requires a waiver. A separate future approval could cover one flexible discovery request on Groq Free after verifying capacity and permissions, limited to 3,000 reserved tokens including at most 512 output, no order. Recheck rollback availability and competition permission before separately authorizing publication. No automatic deployment.
