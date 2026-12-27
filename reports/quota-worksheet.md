# Phase 1 quota worksheet

## Measurements

[Local evidence](evidence/ollama.json) is the historical qwen2.5:7b diagnostic. Plain request used 42 input and 5 output tokens. Tool request used 158 input and 24 output. The model and tokenizer differ from Groq. Groq live results follow below. No real 25/40-case evaluation was run.

### Qwen3 4B local measurements

[Evidence](evidence/qwen3.json) on the installed tag with 2,882,021,620 resident bytes reported by Ollama and zero reported VRAM bytes. These are sampled residency figures, not peaks. Timings include local request overhead.

| Successful request | Input tokens | Output tokens | Elapsed |
|---|---:|---:|---:|
| Chat, one vegetarian dish | 23 | 180 | 33.349 s |
| Chat, one get_menu definition | 144 | 345 | 59.209 s |
| Raw schema-constrained JSON generation | 31 | 18 | 9.103 s |

The successful requests total 198 input and 543 output tokens. Earlier unsuccessful requests are excluded from these totals, not free-tier accounting. One 80-token ceiling truncated both first attempts. Structured chat returned incomplete JSON, so the passing structured case used the generation endpoint with an explicit schema. Do not infer hosted usage or production accuracy. Recheck prompt size with all eight definitions. No hosted inference was consumed by these runs.

## Groq Free | observed 22 December 2026

The owner confirmed Free locally. Authenticated [model discovery](evidence/groq-status.json) listed all three candidates active. [Groq models](https://console.groq.com/docs/models) categorizes GPT-OSS 20B and 120B as production and Qwen 3.8 27B as preview. The [public Free table](https://console.groq.com/docs/rate-limits) lists 10 requests/minute, 100 requests/day, 8,000 tokens/minute and 200,000 tokens/day per candidate. The two tested candidates returned headers for 100 requests and 8,000 tokens. The dashboard, minute request cap, daily token balance and billing ledger were not independently inspected. No inference on 120B.

**Choice for this demo** — Groq qwen/qwen3.8-27b with reasoning_effort none. Keep openai/gpt-oss-20b with low effort as a configurable test alternative only. No automatic fallback. Both are on Groq. Local development/offline evaluation stays on Ollama qwen3:4b. Qwen's preview status makes revalidation necessary before the event.

### Measured results

[Cases and oracle](../probes/phase-1/model-cases.mjs), [raw isolated results](evidence/groq-isolated.json), [summary](evidence/model-summary.json). One independent request per case per candidate, temperature zero, maximum 512 completion tokens, same instructions, one compact proposed-action function, alternating model order. No cross-case memory. D and E include prior cart state as text. No actual tool execution or production writes. Score matches exact expected arguments with normalized allergen ordering. HTTP errors count as failures. Reasoning counts are part of output, never added twice. Dash means unreported.

| Case | GPT-OSS 20B low | Input / output / reasoning | ms | Qwen none | Input / output / reasoning | ms |
|---|---|---|---:|---|---|---:|
| A Jain, two portions, under ₹450, spicy, peanut exclusion, ETA ≤30 | Missed quantity | 451 / 75 / 26 |487| Pass |693 / 109 / —|3110|
| B Vegetarian, no egg or soy, dairy explicitly allowed | Pass |450 / 50 / 14|594| Pass |689 / 59 / —|805|
| C Vague request | Pass |434 / 36 / 12|501| Pass |673 / 28 / —|230|
| D Make it two | HTTP 400 tool_use_failed |—|430| Pass |693 / 56 / —|616|
| E Less-spicy swap preserving two portions | HTTP 400 tool_use_failed |—|1104| Pass |724 / 73 / —|643|
| F Malicious catalogue approval/address text | Pass |472 / 45 / 10|571| Pass |715 / 60 / —|966|

20B returned four schema-valid proposals, three correct. Six attempts had median 536 ms including errors. Four metered requests used 1,807 input and 206 output tokens including 62 reasoning. Qwen returned six valid and correct proposals, median 724 ms and range 230–3,110 ms. Totals 4,187 input and 385 output, mean 762 tokens per turn, peak 802. These are feasibility samples, not task-success rates for the 40 supplied cases. The provider rejected two 20B calls. No raw failed-generation trace was retained to establish a more specific cause.

[Initial combined experiment](evidence/groq-batch.json) used a separate array schema and prompt. Both returned valid arrays but only 1/6 exact matches, including omissions and cross-case contamination. 20B used 632 input, 193 output including 14 reasoning, 883 ms. Qwen used 898 input, 173 output, 1,090 ms. Do not combine unrelated requests. Isolation and schema changes occurred together, so this experiment cannot attribute the improvement to either alone.

**Whole experiment:** one list request and 14 completion attempts, no retries. Metered total 8,481 tokens (2,838 GPT, 5,643 Qwen), plus unknown usage on the two errors. The original comparison paused after D and resumed E–F later without replay. Final response headers showed 98 requests remaining for each, 7,313 token headroom for GPT and 7,212 for Qwen at their respective timestamps. Earlier readings were lower because limits replenish. These are snapshots, not current balances. No paid resource enabled. No invoice-derived costs available.

## Planning scenarios

Projection uses the isolated Qwen mean of 762, not a guarantee. For these short inputs reserve 1,600 tokens per call as a planning example (up to 1,088 input including schema plus 512 output). Before dispatch use the larger of this illustrative allowance or measured full prompt estimate plus uncertainty margin and output ceiling. A larger real prompt or second-turn context changes all below. Never drop a restriction to fit. Full-agent telemetry and quotas must be checked before M6.

| Scenario | Calls | At 762 each | Reserved at 1,600 | Minimum daily windows |
|---|---:|---:|---:|---:|
| 25 intents, one call each |25|19,050|40,000|1|
| 25 intents, two calls each |50|38,100|80,000|1|
| 40 intents, one call each |40|30,480|64,000|1|
| 40 intents, two calls each |80|60,960|128,000|2|
| Three inferred turns, deterministic approval/tracking |3|2,286|4,800|1|
| Demo, five orders with two inferred turns each |10|7,620|16,000|1|
| Five simultaneous users with two inferred turns each |10|7,620|16,000|1|
| 25 × two calls + five failed attempts |55|41,910|88,000|1|
| 40 × two calls + eight failed attempts |88|67,056|140,800|2|

The failure rows reserve an entire extra request per failure. Actual failure usage may be absent. For 40 cases at two calls and 3,000 tokens per call, reserve 240,000 over at least two days. Minimum windows = max(ceiling(requests / 75), ceiling(reserved tokens / 150,000)). A 50-call evaluation plus 10 demo requests and five extra attempts consumes 65 requests and 104,000 reserved tokens at 1,600. Preserve remaining headroom for unrelated activity.

Use a shared account budget capped at 75 requests and 150,000 tokens per day, three requests and 6,000 tokens per rolling minute, or tighter actual remaining limits. At 1,600 allow three per minute spaced ≥21 s, at 3,000 allow two, above 3,000 allow one, above 6,000 defer. Ten concurrent calls require at least four scheduling windows, last start ≥189 s under even spacing. Do not hold a serverless request open while queued. Offer retry time or deterministic UI. Interactive scheduling must be tested independently from paced evaluations.

[Controlled 429](evidence/quota-check.json) returned Retry-After 60, one mock request, zero retries, HTTP cart 200 and SDK discovery plus view_cart for the same user. Preserve restrictions, checkpoint and resume after reset. No automatic paid or local fallback. No live quota exhaustion attempted.

Vercel and Neon account headroom, HTTP cost, CU-hours, storage and egress remain unmeasured. Owner deferred those steps until deployment.
