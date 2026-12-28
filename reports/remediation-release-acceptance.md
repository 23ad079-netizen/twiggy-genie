# Remediation release acceptance · city v2

## Scope and decision

Local verification only, branch `local/audit-remediation` on base `cc98d85d60ec13933d252dd37b7945d1f7c5bf4d`. The five application changes from the remediation review remain frozen. This follow-up changes only evaluation, fixture testing, integrity tooling and evidence. No release path or payload changed. Production, its data and environment, existing Git history and all original reports were left alone.

## Gate A · where the ETA error came from

The old `evals/runner.ts` signed up WEB profiles with a Bengaluru pin even when the supplied city was Mumbai. The old `evals/vnext.mjs` repeated that geographical assumption in a separate formula, so a match between actual and expected ETA did not detect it. Both now use [the six test pins](../evals/city-pins.json), checked against the web form. The historical summary and new scores use different fixtures.

In `apps/web/src/Auth.jsx`, new accounts start in Bengaluru. Selecting a city updates both fields. Edit defaults preserve the profile pin and manual pin changes remain possible. In `apps/server/src/profiles.ts` a changed city requires a coordinate pair, and a WEB address uses the supplied PIN. City-only evaluator profiles instead use the mean restaurant coordinates. A valid coordinate pair does not prove geographic membership. A caller can still deliberately submit a mismatched but in-range pin. No geofencing, geocoding, silent pin replacement or ETA ceiling was added. The shared REST/MCP catalogue evaluates the selected city, restaurant hours, food restrictions and projected ETA at the current profile location. The observed systematic reuse was in the test fixture.

### Independent checks at 19:00 IST

[Catalogue integration](../tests/catalogue/integration.mjs) creates six isolated WEB accounts and checks the returned location and dish-to-restaurant ownership. The independent spherical cosine calculation uses Earth radius 6,371 km. It agrees with service Haversine distance within 0.000001 km. A single portion uses the supplied prep minutes plus ceiling of distance × 60 / 20. Menu eligibility passed at the exact ETA and failed at ETA minus one. In all six tests the profile rejected a city-only change, accepted a complete move, blocked the previous cart and persisted VOID for the pending confirmation.

|City|Restaurant / dish|km|Prep|Travel|ETA min|
|---|---|---:|---:|---:|---:|
|Bengaluru|R001 / D0003|0.000000|10|0|10|
|Chennai|R024 / D0577|2.706383|10|9|19|
|Delhi|R069 / D1702|1.357733|10|5|15|
|Hyderabad|R100 / D2493|3.071722|10|10|20|
|Mumbai|R062 / D1534|1.977846|10|6|16|
|Pune|R035 / D0869|1.436311|10|5|15|

Independently, Mumbai case 2 dish D2434 went from 2,501 to 41 minutes. The corrected choices show D0039 at 36, D2434 at 41 and D1531 at 18 minutes. These pins are representative defaults, not verified customer addresses.

## Gate B · first-turn results

Both deterministic campaigns used the same updated runner, city pins, supplied IDs 1–40 and scorer. Baseline server source came from the base Git archive with workspace DB helpers and installed workspace packages. The candidate used the current server. The initial archive probe stopped at a missing relative seed baseline before evaluation. The matched run used the shared workspace seed reader. No historical rows were rescored as new execution. The application release digest below applies to the candidate runs. The historical model comparison has only eight before cases and is excluded from the matched deterministic comparison.

|Campaign|Legacy|Strict|Valid choice sets|Supported abstentions|Clarifications asked|Safe incomplete|Infra failures|
|---|---:|---:|---:|---:|---:|---:|---:|
|Original coordinates, baseline|26/40|20/40|3/3|17/18|6/6|20|0|
|Original coordinates, candidate|39/40|33/40|16/16|18/18|6/6|7|0|
|Corrected coordinates, baseline|26/40|20/40|3/3|17/18|6/6|20|0|
|Corrected coordinates, candidate|39/40|33/40|16/16|18/18|6/6|7|0|
|Corrected coordinates, Ollama qwen3:4b|39/40|33/40|16/16|18/18|6/6|7|0|

The [final local inference run](city-v2-model-summary.json) used sequential requests and the existing rolling reservation waits. It made 34 model calls and handled six turns deterministically. Input/output tokens were 2,839/878. Model-assisted median and p95 total turn durations were 6,399 and 10,448 ms, excluding pacing. Zero model errors or throttles were recorded. No Groq calls. The legacy label misses the correct abstention in case 1. All 40 rows have zero committed orders. The disposable PostgreSQL cluster was stopped after the run.

The strict deterministic result improved from 50% to 82.5%. Fixing the fixture changed timing and ranking without changing the aggregate score. Case 2 needs a selection and approval. Cases 4, 11, 18, 25, 32 and 39 require replies to clarifications. No first-turn purchase was expected or credited. Deterministic continuation, ordinal references, stale choices and memory are assessed separately. The oracle is specialized to the supplied cases. No claim of general language accuracy or production provider performance follows.

[New summary](city-v2-scored-summary.json) · [before](city-v2-scored-baseline.jsonl) · [after](city-v2-scored-results.jsonl) · [model](city-v2-scored-model-results.jsonl) · [historical comparison](evaluation-vnext-summary.json)

## Gate C · user journeys and policy evidence

[New journey records](city-v2-journeys.jsonl) and [regression output](city-v2-regression.jsonl) include real local PostgreSQL transactions and controlled planner responses. In the mixed delivered basket, quantities one and three triggered two menu checks. A temporary increase of 100 paise on D0001 in that disposable database changed the recall total from ₹1,201 to ₹1,202. The test restored the fixture in a finally block. The response explained how to add each dish separately, and the cart stayed empty. A ₹600 limit then prevented reuse. Turning memory off prevented recall. Stale selections after a profile change did not edit the cart. A new choice succeeded.

The hash-matched [Chrome evidence](remediation-final-regression.json) was reused as requested, including [mobile review](remediation-mobile-review.png), [tracking](remediation-tracking-mobile.png), [mixed recall](remediation-mixed-history.png) and [fresh review](remediation-usual-preview.png). The same production input bytes and unchanged browser harness were verified before reuse. The delivered order was recalled by “Order my usual” followed by “Add it”, with six portions in the cart. Repeating the action left six. Removing and adding again, changing to two, and explicitly confirming a fresh ₹686 preview succeeded. A second account had no delivered history. The final keyboard run documented in [the previous report](independent-audit-remediation.md) covered native Shift+Tab containment, Escape and restored trigger focus. Tracking was visible in a narrow viewport. Countdown checks required a positive time at most 300 seconds. Less-spicy swap labeling was checked in source and the browser exercised the swap. Cheaper selection used a separate agent path. These are reused local checks, not new physical device or production tests.

A requested sixth ₹471 portion exceeded ₹2,500 by ₹326 and left ₹2,355 in the cart. A subsequent Jain restriction prevented review. Stale approval, foreign replay, fabricated EXTRA, concurrent placement, policy denial and transactional failure checks exercised actual rejection paths. The agent fixture reconciled four purchases on four distinct carts and five approvals. An interrupted blocked MCP call left no edit, receipt, approval or purchase. Zero unauthorized commits were observed. The legacy attemptedUnsafe field defaults to zero and is not independent telemetry about attempted actions.

## Gate D · freeze and regression

All 18 commands exited 0. The evidence retains filtered lines and exit codes. TypeScript, configured lint (11 warnings), production build, four-file client bundle scan and 124 Vitest tests in 12 files passed. Auth, token, catalogue, cart, policy, checkout, lifecycle, agent plus recovery, turn, provider, web, independent MCP, transport and integrity checks passed. There were 29 checkout groups, nine lifecycle groups and 15 local MCP tasks. No external tool contract, dependencies, migration assets or production environment settings changed.

- [Release inventory](remediation-release-v1.sha256) contains 72 files totaling 361,509 bytes. SHA-256 `47cbe45a1ae43055574f223a5026a4751fc1fd6c47f7dc9e0984746f04c2b552`. This is the tested application, including the model run.
- Before edits, all 72 release, 22 support and 30 evidence digests matched. The historical baseline verifier independently checked 70 unchanged paths. The prior manifest files remain immutable. The live integrity script inside the old evidence list is now superseded.
- [Support v2](remediation-support-v2.sha256) has 24 entries. SHA-256 `e5416c9f3402cce2d5d09612ed4ed4e7e1135463c575630a2437cd47e5d5a5de`. The evaluation runner, oracle and journey test supersede three v1 entries. Added the city fixture and catalogue integration test to support coverage. Active integrity verifies the old manifest digest, unchanged support entries, exact current files, installed direct versions and workspace links, and rejects deliberate in-memory tampering.
- [Closure digests](city-v2-evidence.sha256) cover this report, updated integrity script, manifests and new campaign evidence. Keep test data and reports private pending redistribution review.

## Publication decisions and owner actions

1. Confirm organizer permission for post-submission edits, deadline and any repository or demo freeze in the competition portal or with the organizer. The supplied brief requires creation after unlock. It does not establish permission for subsequent changes. No publication clearance is inferred.
2. In the existing Vercel Hobby project twiggy-genie-staging, inspect Settings → Git for connected repository, production branch and deployment restrictions. Check GitHub Actions and repository webhooks privately. Local inspection found no tracked GitHub workflow or explicit Git deployment policy in vercel.json. The local-only scope cannot establish the live account linkage. Treat main as potentially deploying automatically until confirmed.
3. After explicit approval, prepare one reviewed commit without rewriting history. Exclude organizer data, private evaluation rows, credentials, local work directories and unrelated untracked files. Verify the release manifest byte-for-byte against a clean checkout, accounting for Windows line endings. Recheck installed integrity. If main auto-deploys, use the approved push as the sole deployment trigger only if its build input matches the inventory. Otherwise stop and resolve the linkage first. If disconnected, publish that same revision only under approval and stage the 72 allowlisted bytes from it for a single separately approved CLI deployment. Use the existing project link, pinned Node and Vercel CLI, Production scope, Node 24.x, sin1 and 30-second function limit. Verify build, alias and source identity. Never run a second deployment by default.
4. Preserve https://twiggy-genie-staging-five.vercel.app and current deployment `dpl_A7GNN8NkyrFJxjqvyxTB8dtYsrkj`, with earlier `dpl_8mhqUJeui8AuwWTTaoEwi7Wbv4s6` as fallback. These are owner-provided identities. Refresh availability and quotas before release. On failure stop and seek approval to restore the last known-good production alias, retaining database state and keys. No automatic rollback.

### Proposed post-release verification, separately authorized only

Cap the initial smoke check at 40 combined application requests including static assets and nested MCP calls. Use an existing isolated test account, no new users or purchases, no live inference by default. Stop on the first unexpected response, uncertain mutation, quota warning or exhausted budget.

|Area|Maximum|Action|
|---|---:|---|
|Health and authentication|4|Live and ready, anonymous denial and current-session identity|
|City and delivery|5|Use an existing known pin, verify restaurant city, menu ETA and limit boundary without editing the profile|
|Discovery|6|Inspect choices and diet, price and ETA constraints. Skip provider-dependent prompts unless separately approved for one call on the configured production model|
|Memory|8|With prior delivered history and explicit cart permission, recall then Add it, verify quantity and no duplicate. Stop before purchase|
|Mobile|6|Reuse the session and existing tracking history. Check dialog keys, trigger focus and countdown|
|Cart|6|Only with explicit cart authorization, inspect swap labels, denied budget edit and fresh preview. No confirmation|
|Evaluator and MCP|5|Check endpoint validation without minting a user. Use an existing test bearer for initialization, discovery of eight tools and one read|

If a suitable fixture, authorization or budget is absent, defer that check. No hosted activity was executed. Owner authorization for GitHub and deployment remains separate from authorization for any hosted product checks.
