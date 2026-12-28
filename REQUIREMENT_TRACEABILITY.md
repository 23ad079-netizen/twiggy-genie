# Acceptance matrix and architecture review

## Local audit candidate · 28 December 2026

M1–M5 and G1–G3 local regression evidence is in reports/remediation-final-regression.json and reports/remediation-regression.json. M6 uses the original legacy score alongside the versioned oracle in evals/vnext.mjs. See reports/remediation-defect-traceability.md and reports/independent-audit-remediation.md. Earlier phase statuses below are historical. This candidate has no hosted acceptance.


**27 December 2026 | FINAL LIVE PRODUCTION UAT ACCEPTED — PUBLICATION PREPARATION COMPLETE (`dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6` LIVE AT `https://twiggy-genie-staging-five.vercel.app`, `sin1`).** All 15 live UAT stages passed with **0 P0/P1/P2 defects** ([reports/final-production-user-acceptance.md](reports/final-production-user-acceptance.md)): 2/2 synthetic accounts, 3/3 bounded simulated orders (high-value `₹2,058` double approval, full `150 s` `PLACED→DELIVERED` lifecycle + SSE `Last-Event-ID` replay, `<45 s` cancellation), G2 preference memory, cross-user isolation, and independent `@modelcontextprotocol/client` v2.6.0 connection discovering exact 8 tools. Minor P3 mobile illustration overlap (`uat-02-landing-mobile.png`) deferred. Rollback preserved: `dpl_CXsk7G74D29szTet7RJwYWqPN1U7`. Release manifest unchanged: `reports/phase-12-release-files.sha256` (`8b4d752a...ee496`, 72 files). See [reports/final-publication-readiness.md](reports/final-publication-readiness.md).

**27 December 2026 | FINAL PRODUCTION RELEASE VERIFIED — `dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6` LIVE AT `https://twiggy-genie-staging-five.vercel.app` (`sin1`, 72-FILE MANIFEST `8b4d752a...ee496`, 5/5 HOSTED SMOKE CHECKS PASS).** Rollback preserved: `dpl_CXsk7G74D29szTet7RJwYWqPN1U7`. See [reports/phase-12.md](reports/phase-12.md) and [reports/final-product-audit.md](reports/final-product-audit.md). Checkpoint H remains **conditionally closed** (`249 / 300`, T11 `PARTIAL — Local PASS / Hosted Isolated Incomplete`, no demonstrated main app defect). Phase 9 **ACCEPTED**. *(Historical entries below are preserved for audit trail.)*

**27 December 2026 | H OPEN.** [Isolation review](reports/checkpoint-h-closure.md). The dedicated Hobby and Neon Free setup is in progress. Signed adapter canaries passed. No preview deployment or isolated hosted traffic yet. 244/300 accounted, 51 reserved, five protected. Production preserved and Phase 10 blocked.

**27 December 2026 | H OPEN.** [Isolation review](reports/checkpoint-h-closure.md). Hobby and Neon Free availability confirmed. Local signed gateway passed 37 negative checks and the nested review. Empty isolated Vercel project linked, no deployment yet. T11 hosted isolation cases pending. 244/300 charged, 51 reserved and five held. Production unchanged. Phase 10 blocked.

**27 December 2026 | H OPEN.** [Local isolated schedule and preflight stop](reports/checkpoint-h-closure.md). Local 51/51 rehearsal and T8 pre-write review passed. Hosted isolation and free project capacity unconfirmed. No hosted experiment or provisioned resources. Approved transfer applied, 244/300 charged, 51 reserved and five held. T11/V04–05 remain partial. No Phase 10 before independent H acceptance.

**H OPEN | [Original requirements audit and authorization boundary](reports/checkpoint-h-closure.md).** Earlier entries are historical. DB06–07, V03, public T1/T4 core, hosted cancellation, E double approval and F delivery stand. V04–05 and T11 remain partial. D exact replay is unexecuted. No required server crash or audible transcript. Proposed isolated run only, 51 of 56 remaining units subject to reallocation and separate approval. Zero production order slots. Independent H acceptance required before Phase 10.

**27 December 2026 | H OPEN.** E high-value checkout PASS. F delivery, browser cursor replay and independent reconciliation PASS. D replay and cancellation blocked. 244/300 charged, no order slots. [Current results](reports/checkpoint-h-hosted.md). Independent review required before Phase 10.

**27 December 2026 | H OPEN.** D commit PASS. Browser recovery test FAIL. Exact replay and cancellation BLOCKED. Group E slot preserved. [Current results](reports/checkpoint-h-hosted.md). Independent review required before Phase 10.

**27 December 2026 | H OPEN.** C baseline reconciled. D purchase confirmed, recovery BLOCKED. No checkout replay or cancellation sent. [Current results](reports/checkpoint-h-hosted.md). Independent review required before Phase 10.

**27 December 2026 | H OPEN.** Post-B reconciliation PASS. Corrective C initial session and cart checks PASS. Group C PARTIAL pending owner reconciliation. [Current results](reports/checkpoint-h-hosted.md). Independent review required before Phase 10.

**27 December 2026 | H OPEN.** Group A reconciled PASS. Group B nested execution and normal cleanup PASS. Premature disconnect inconclusive. Independent post-B counts pending. [Current results](reports/checkpoint-h-hosted.md). Independent review required before Phase 10.

**27 December 2026 | H OPEN.** Corrective Group A runtime checks PASS. Post-batch independent reconciliation pending. [Current results](reports/checkpoint-h-hosted.md). Independent review required before Phase 10.

**27 December 2026 | H OPEN.** Corrective Group A preflight PARTIAL. Vercel identity and usage verified. [Current results](reports/checkpoint-h-hosted.md). Independent review required before Phase 10.

**27 December 2026 | Corrective deployment READY.** Production alias confirmed on dpl_CXsk7G74D29szTet7RJwYWqPN1U7. [Deployment evidence](reports/checkpoint-h-corrective.md#deployment-record). TS2688 recurred twice. No application checks on this build. H and T11 remain OPEN. No Phase 10. Earlier readiness and deployment notes are historical.

**27 December 2026 | Corrective candidate prepared locally.** [Review and bounded H sequence](reports/checkpoint-h-corrective.md). No hosted changes. Passive evidence verified locally. TS2688 packaging cause and hosted H/T11 remain open. Independent acceptance required before Phase 10.

**27 December 2026 | H and T11 OPEN.** [Local diagnostic results](reports/checkpoint-h-local.md) supersede design-only status. Local transport, cold recovery, approval, contention, stub failures, replay and keyboard checks passed. Both UX fixes remain undeployed. Hosted packaging cause and outstanding hosted rows remain open. No new hosted charges. Independent acceptance required before Phase 10.

**27 December 2026 | H and T11 OPEN.** Approved caps 15/15/20/45/15/140/50 within 300. [Evidence and balance](reports/checkpoint-h-hosted.md) and [proposed procedures](reports/checkpoint-h-design.md) supersede earlier budget requests. Local keyboard review identified focus loss and empty-cart wording. TS2688, full accessibility, premature disconnect, deadline, distinct-instance recovery, provider faults, checkout and streaming remain open. Design only. Independent H acceptance required before Phase 10 or release.

**Checkpoint H open | December 27.** [Current T11 evidence](reports/checkpoint-h-hosted.md) supersedes earlier pending notes. Hosted health, normal transport disposal, nested SDK cart parity, two isolated Chrome profiles and grant revocation passed. Disconnect propagation, fault isolation, cold recovery, order flows and SSE remain open. No Phase 10 or release.


Integrated production deployment PASS on 2026-12-26. Vercel READY dpl_J4b3tPEqCujy1DGnRt1c8SoNqLJG. Hosted checkpoint H remains OPEN. No application checks authorized or run in this deployment step. Phase 10 requires independent H acceptance. See reports/phase-9-readiness.md for the repeated TS2688 packaging diagnostics. Start with liveness and migration readiness after approval. Maximum proposed 300 invocations. No live inference until model access, capacity and permission are confirmed.


PHASE 8 LOCALLY VERIFIED FOR CONTINUATION — HOSTED ACCEPTANCE AND FULL EVALUATION PENDING

PHASE 7B CORE HOSTED VERIFICATION PASSED — HOSTED CHECKPOINT H REMAINS OPEN

Local Phase 9 implemented and verified for integrated review. M1, M4, G1 and T8 now have local Chrome evidence in reports/phase-9.md. Server authority and UI recovery remain subject to T11. Phase 7 acceptance withheld. Earlier authorization notes below are historical. Phase 10 has not started.


**PHASE 7B CORE HOSTED VERIFICATION PASSED — HOSTED CHECKPOINT H REMAINS OPEN**

The owner accepted the hosted core. Phase 7 and H await independent closure. [Local Phase 8](reports/phase-8.md) proceeds under specific authorization. See the [H and T11 ledger](reports/checkpoint-h.md) before any further hosted work. Earlier stop instructions below record historical checkpoints.


Source of requirements is the supplied brief, dataset README and pre-implementation request. Phase 2 storage accepted. [Phase 3 local verification](reports/phase-3.md) covers identity, profiles, grants and exact evaluator issuance. Phase 3 accepted. [Phase 4](reports/phase-4.md) covers local T2 reads and the catalogue portion of T6/T7. Phase 4 accepted. [Phase 5](reports/phase-5.md) covers local cart edits and restrictions. Phase 5 accepted. [Phase 6](reports/phase-6.md) verifies checkout and request-driven order history locally. Phase 6 accepted. [Phase 7A](reports/phase-7a.md) verifies production MCP locally. **PHASE 7B CORE HOSTED VERIFICATION PASSED — HOSTED CHECKPOINT H REMAINS OPEN**. The [readiness audit](reports/phase-7b-readiness.md) records Neon PASS and Vercel READY. [Hosted evidence](reports/phase-7b.md) separates the earlier loopback rehearsal. Public HTTPS, both MCP eras, 15 tasks, security checks and five-state SSE replay passed. Nested HTTP, server abort/disposal and remaining T11 fault checks are open. Agent work has not started. Test IDs refer to [evaluation](EVALUATION_PLAN.md). Points reflect checklist areas once each.

| Requirement | Planned owner and contract | Verification |
|---|---|---|
| M1 Auth and model · 10 | Identity, profile, [relational ownership](DATABASE_DESIGN.md), address, four diets, exclusions, budget | T1 local signup, login, versioned profiles, two-user isolation and revocation passed. Model workflows deferred |
| Required token | [HTTP adapter](API_SPECIFICATION.md) public POST /api/eval/token | T1 exact response and Phase 1 synthetic HTTP identity passed. T4 public interoperability remains open |
| M2 Commerce · 15 | Catalogue, dish filters, travel, schedules, cart, simulator and cancellation | T2 seed, same-dish filters, ETA, hours and read-only projections passed. T6 cart pricing, concurrent edits and rollback passed. T3 lifecycle and T5 checkout passed locally |
| M3 MCP · 20 | [SDK endpoint](MCP_TOOL_SPECIFICATION.md), per-user bearer, typed schemas | T4 local SDK and Inspector discovery, eight production tools and 15 direct rehearsal tasks passed. Hosted clients deferred to H |
| search_restaurants, get_menu | Authenticated REST catalogue and shared services | T2 R001/D0001 and independent intent 1 passed. T4 local discovery, menu and search passed. H pending |
| add_to_cart, view_cart | Authenticated GET /api/cart and POST /api/cart/items | T6 all six actions, invalidated quotes on rejected edits and durable replay verified locally. T4 REST/MCP parity passed locally. H pending |
| preview_order, place_order | [Checkout transaction](SECURITY_AND_GUARDRAILS.md) | T5/T6 single-use, expiry, snapshot, concurrent retries and double consent passed locally with 199999/200000/200001 paise, original D0001 ×6 and four rollback points. T4 passed locally. H pending |
| track_order, cancel_order | Order service | T1/T3 owner isolation, scheduled catch-up and 44.999/45 second cancellation passed locally. T4 passed locally. H pending |
| M4 Agent · 20 | [Controller and React](AGENT_DESIGN.md) using same MCP endpoint | T8 natural language, quantity, swap, remove, ambiguity, automatic preview then one yes, two above ₹2,000 |
| M5 Guardrails · 15 | Commerce policy and constrained dispatch | T5–T7 no diet/allergen violations, cap enforced, >₹2,000 second approval, injected instructions ignored |
| M6 Evaluation · 10 | Real runner and README report | T9 ≥25 with task success, violations, calls, latency and cost |
| Engineering · 10 | [Architecture](ARCHITECTURE.md), migrations, tests, [release](IMPLEMENTATION_ROADMAP.md) | T10 clean deploy, public repo after unlock, README token steps and architecture |
| G1 streaming and visible calls | Chat stream and cart panel included in initial web build | T8 visible progress, tool names, live cart |
| G2 preference memory | Delivered history with consent | T10 same-user usual and cold start |
| G3 live tracking | History replay and SSE | T10 ordered updates pushed to chat |
| Bonus · +30 listed | Separate voice, Hinglish, group or contextual suggestion work | Live demonstration and option-specific tests in roadmap |
| Hidden evaluation | External-only test runner | 15 rehearsal tasks across T1–T7, no assumed secret outcomes |
| Walkthrough | Backend consent, ask/act state chart, run artifacts | Explain replay prevention, show paired ambiguous/resolved turns, present actual failed case and rerun |

## Consistency review

- The brief fixes names and token shape. Edit actions extend add_to_cart to avoid adding a ninth tool. REST and MCP are peers calling the same services. Genie uses MCP exclusively for ordering.
- The architecture supports single ownership across browser and external grants for the same account. Fresh evaluation tokens deliberately do not share users. Tracking streams are projections. Only Commerce changes order state.
- Preview IDs are capabilities bound to snapshots. The extra stage descends from the preview and cannot place independently. Confirm evaluator acceptance of the second challenge. External human consent remains a host trust boundary.
- G1 appears optional in scoring but streaming and trace are in the expected UI, so ship in core. Optional memory and pushes follow stable ownership and history.
- The [data audit and decision register](PROJECT_ANALYSIS.md) documents missing facts, impossible fixtures and opening-time risks. Adopted decisions are recorded separately from evaluator questions in the [Phase 0 report](PHASE_0_REVIEW.md). No known missing mandatory component in this plan. Runtime compatibility, safety and scoring remain unverified until implementation and tests.

## Phase 0 additions

| Review requirement | Ownership | Evidence gate |
|---|---|---|
| Free-only inference, database and hosting | Architecture and release | Phase 1 model IDs, account quota, cold start and connection checks before reliance |
| Approved limits survive failed edits | Commerce and database | T5/T6 independent policy commit, stale preview rejection, failed swap and new allergy |
| Request-driven lifecycle | Commerce | T3 independent pool restart and SSE replay passed. Pool idle during wait. Hosted stream verification deferred |
| MCP discoverability | Tool registry | T4 both local protocol paths, quantity and price projections, safe summaries passed. Public HTTPS pending |
| Honest evidence | Evaluation runner | T9 provider-separated cohorts, quota, cost and unexercised outcomes |

Inspector satisfies the brief's real-client option. The SDK harness adds regression evidence. Public repo creation remains gated by unlock verification. No Phase 1 acceptance result is claimed.

## Serverless traceability

| Boundary | Phases | Required evidence |
|---|---|---|
| Hobby eligibility, quotas and free model fallback | 1, 8, 12 | Account checks, T11, actual fallback entitlement or documented degraded mode |
| Public SPA, Commerce, /mcp and /api/eval/token | 1, 3, 7, 9, 12 | [Hosted T1/T4 evidence](reports/phase-7b.md) passed on staging. T11 partial. |
| Durable conversation, credentials, quotas and idempotency | 2, 3, 5, 6, 8 | T1/T5/T6/T8/T11 across isolated processes |
| Reconciliation, bounded streams and missed-event recovery | 6, 9, 11 | [Hosted reconnect and independent counts](reports/phase-7b.md) passed. T11 cleanup and concurrent readers open. |
| Approval to advance | Every phase | [Evidence report and independent review](VERIFICATION_AND_ACCEPTANCE_PLAN.md) |

Use [detailed work packages](DETAILED_IMPLEMENTATION_PLAN.md). No optional work may compensate for failed M1–M6 checks.
