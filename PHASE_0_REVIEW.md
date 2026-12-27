# Twiggy Genie | Phase 0 independent review

**Historical design verdict — READY FOR PHASE 1**, limited to compatibility and feasibility work after explicit approval. Production readiness and hosted interoperability remain unproven. No unlock evidence was supplied. No public repository, deployment, dependency installation, model download, billing change or application implementation occurred.

## Evidence and scope

Reviewed the supplied brief and planning request, original extracted README and five data files, and all ten planning documents. This is a design review with read-only local analysis and public documentation checks. No paid APIs, provider accounts or inference requests were used. Provider limits can change. Confirm account-specific terms before provisioning.

## Corrections and rationale

| Earlier risk | Revised decision |
|---|---|
| Redundant approval before preview | Clear ordering intent triggers backend preview. Show exact quote, then one explicit approval. A separate new approval is needed only above ₹2,000 |
| Assuming a confirmation proves human intent | Server-generated random, single-use, owner and snapshot-bound five-minute capability. Host attestation cannot prove an external human approved. Genie gates actual user events |
| Failed edit could preserve an unsafe quote | Commit stronger policy and invalidate first, then attempt item transaction. Fail closed on unresolved restrictions. Filters alone never change state |
| Budget override through confirmation | Compute integer paise using strictest profile and active limits. Approval never changes eligibility. ₹2,000 exactly is ordinary. ₹2,000.01 needs two approvals if permitted |
| Repeated or uncertain writes | Composite owner keys, transaction-specific receipts, lock ordering and one order per cart. Lost secrets require a fresh preview. Keyed committed retries return prior result only |
| Idle polling and stale cancellation | Persist deadlines, reconcile elapsed transitions before reads and cancellation. Wait only during a bounded tracking request. Disconnection delays notifications, never extends cancellation |
| Opaque search and version assumptions | Quantity projections, documented filters, safe summaries, structured and text results, separate current and legacy transport checks |
| Paid inference and assumed continuous hosting | Free-only adapters, quotas and early compatibility gates. No billing or paid fallback |

## Dataset evidence

SHA-256 of raw bytes concatenated without delimiters in the exact order below is **506c2fa15e390f465effe3e03aba09e622e3f484e4c39b02a2ab11e3c22f21ba**. This identifies the extracted files, not the original ZIP.

| File | SHA-256 |
|---|---|
| dishes.csv | ED8FE10BC0F576BE5444E81FE093D5C9E68EE53C09640669550BB54640B92F95 |
| dishes.json | C83E1DEA36BC499CC46E5B01205694A7C3315D16720AB6CAEA08B3ED15B15C23 |
| intents.json | 9135AEE90A94CC974C912253203610D96D07E3C94F9AFA4B1B42BD012DF0A2BC |
| README.md | 15EE2593A9CF02BF73914B46C2CD5A4428FB03DBBB85DAA2B59443A3C3C320B2 |
| restaurants.csv | 49DD90A100C5CAB710B88E5E828D7276FA050F7D9F3EBF842F0CACA1D6814DD8 |
| restaurants.json | 4B5456C2FC5D90E8F641A93BF0ED376503597E3EAB25F3B7B5B1142235EAED08 |

- Independently compared complete CSV rows with normalized JSON. Both pairs match, consistent record types, no missing scalar values, contiguous 120 restaurant and 3,000 dish IDs, 25 dishes per restaurant. All 120 restaurant names unique. Of 2,118 restaurant/name combinations, 1,379 occur once, 607 twice, 121 three times and 11 four times. No deduplication.
- Veg 2,032, egg 193, nonveg 775. All 768 Jain flags are veg. Egg allergen appears on 193 egg and 62 nonveg dishes. Seven allergen labels, no repeated labels within a row, 875 explicit empty lists. Spice zero appears 430 times. See [full distributions, fields and injection IDs](PROJECT_ANALYSIS.md). Eight hostile descriptions attempt false exclusivity, address substitution or fabricated approval.
- 111 open flags. All 12 overnight rows are open-flagged, four each in Mumbai, Hyderabad and Chennai. Live IST 02:00–09:59 has no open options. Bengaluru, Delhi and Pune also have none from 23:00 to 02:00. Use flag plus schedule, no special evaluator override.
- Reviewed IDs 1–40, 13 distinct texts, 22 veg, 12 nonveg, six Jain and no eggetarian. Only #5 has budget. At 19:00 IST a data-only calculation for #1 finds four candidates using Bengaluru centroid (12.9680135, 77.587095), assumed 20 km/h, spice ≥4, strict ₹300 cap, ≤30 min, veg and no peanut. This is a feasibility check, not model performance.
- #5 Pune has no open paneer biryani, ₹400 also rules out ten portions. #6 names absent Spice House 7. #15/29 lack local open chicken biryani, #20/34 lack matching local dessert options. #3 and repeated soy/egg conflicts warrant safe responses. [All case groups and scoring](EVALUATION_PLAN.md) preserve original inputs and distinguish unexercised assertions.

## Public provider evidence and environment

| Component | Verified public information | What remains unverified |
|---|---|---|
| Groq Free | [Free table](https://console.groq.com/docs/rate-limits) lists qwen/qwen3.8-27b at 10 RPM, 100 RPD, 8,000 TPM and 200,000 TPD. [Model card](https://console.groq.com/docs/model/qwen/qwen3.8-27b) marks preview. [Tool support](https://console.groq.com/docs/tool-use) includes function calling | Actual organization limits, model access, preview retirement, response quality and throttling. Stop if unavailable. Never purchase capacity |
| Local Ollama | [qwen3:4b](https://ollama.com/library/qwen3:4b) lists tools and a roughly 2.5 GB artifact | Peak RAM, CPU speed, tool fidelity and active model path. Keep local only |
| Neon Free | [Pricing](https://neon.com/pricing) advertises no card, 100 CU-hours monthly per project, 1 GB storage, 5 GB egress per project and up to 2 CU. At 0.25 CU constantly active, 30 days would consume 180 CU-hours | Measure idle suspension, cold connections, migration privileges and storage growth. Use pooled runtime TLS and idle eviction |
| Vercel Hobby | [Hobby quotas](https://vercel.com/docs/plans/hobby), [function limits](https://vercel.com/docs/functions/limitations) and [eligibility](https://vercel.com/legal/terms) checked. See [feasibility matrix](PHASE_1_EXECUTION_PLAN.md) | Verify account eligibility, project routing, stateless transport, actual duration and streaming under concurrency |
| MCP | [Official TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) identifies v2 stable client and server. [Transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) differs from legacy initialization | Exact compatible versions of Node, Zod, Express, transport adapters and Inspector still require a live matrix |

Local read-only checks found Node 24.17.0, npm 11.13.0, PostgreSQL client 18.4, Git 2.53.0.windows.2, Python 3.10.9, Ollama executable and about 15.27 GiB reported total RAM. The default user model manifest for qwen3:4b was absent. This does not establish server health, alternate model storage, free disk or GPU performance.

**Final stack** — TypeScript, React, Vite, TanStack Query, Express, PostgreSQL, Drizzle, Zod, official MCP TypeScript SDK, deterministic controller, Groq Free hosted and Ollama locally, Neon Free and one proposed Vercel Hobby project. Use local Vitest, Supertest, Playwright and Inspector. Keep secrets server-side. No paid API keys, paid add-ons, card enrollment or background keep-alive. If a free gate fails, document it and pause the affected hosted path.

## Decisions and outstanding questions

One active single-restaurant cart, zero simulated delivery charges and taxes, Haversine travel at 20 km/h, maximum parallel prep, cancellation before PREPARING. Missing sample budget fallback is ₹2,000 in the harness only. Preserve exact public profile-to-token API. The backend knows restrictions from profile and explicit commands only. A bearer client can omit chat constraints or assert consent dishonestly. Trusted human verification would require a separate approval surface.

Ask evaluators to clarify live schedule versus open flag, cold-start allowance, protocol support and expected parameters for the second approval, and treatment of infeasible fixtures. None is presented as an additional grading rule. Separately verify brief unlock and seed redistribution permission before publication. No account, credential or hosting readiness is presumed.

## Updated sequence and Phase 1 exit criteria

Follow [roadmap](IMPLEMENTATION_ROADMAP.md). Compatibility probes → schemas and test oracles → persistence → identity → catalogue → cart → checkout and lifecycle → MCP → agent → web → mandatory evaluations → optional enhancements and selected bonus → release.

Phase 1 begins only after user approval. Its acceptance evidence must include the following.

1. Record exact SDK/runtime versions and a passing free Inspector and SDK client exchange for typed discovery, JSON/text parity, bearer failure, version handling and cancellation of streams. Include legacy handshake or document a specific incompatibility and resolve before sign-off.
2. Validate actual Groq free entitlement and quota headers, one safe tool proposal and one invalid proposal rejection on each provider. Record local model digest, memory and latency. No paid substitutions.
3. Verify free Neon connectivity, migration transaction and reconnect after idle. Confirm no recurring SQL when idle. Verify Vercel Hobby eligibility and allowances, cold and warm HTTPS, proxy header preservation, streaming, memory and restart recovery on a separately authorized test deployment. No public repository before verified unlock. Pending authorization leaves this gate open.
4. Capture all 40 oracle IDs, contract fixtures for the exact test token and eight tools, quota worksheet and redacted evidence. Separate measured results from proposed tests. No production feature work until the compatibility risks are understood.

## Final consistency review

[Architecture](ARCHITECTURE.md) routes both clients through the [same tool registry](MCP_TOOL_SPECIFICATION.md). [HTTP](API_SPECIFICATION.md) and MCP share a Commerce owner. [Database](DATABASE_DESIGN.md) supports the [security transaction boundaries](SECURITY_AND_GUARDRAILS.md). [Genie](AGENT_DESIGN.md) requests consent after preview. [Traceability](REQUIREMENT_TRACEABILITY.md) covers M1–M6, G1–G3 and bonuses. Vercel Hobby is a conditional candidate for a demo with intermittent traffic. No guarantee of continuous availability or evaluator timeout compatibility. Phase 1 exists to measure these risks.

## Superseding planning decision

**READY FOR INDEPENDENT PLAN REVIEW.** Vercel replaces the prior hosting preference. The runtime is request-scoped. PostgreSQL stores the grant, turn, quota, quote and history records. Genie recovers credentials through expiring encrypted envelopes. No startup sweep is required. Only an active request can wait for a deadline. The [verification protocol](VERIFICATION_AND_ACCEPTANCE_PLAN.md) applies to every phase, including 1B. This revision grants no implementation authority.
