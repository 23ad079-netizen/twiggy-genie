# Phase 1 | Feasibility checklist

**Historical checklist. Current status — ACCEPTED FOR LOCAL IMPLEMENTATION — HOSTED VERIFICATION PENDING.** The [owner decision](reports/phase-1.md) supersedes the original sequencing. Hosted work moves to mandatory checkpoint H after Phase 7. Begin only after explicit Phase 1 approval. Use isolated, disposable probes and synthetic identities. No production features, public repository, real orders or billing. Obtain explicit authorization for any external provisioning, test deployment or publication. A blocked external test remains incomplete.

## Official constraints checked during planning

These are public limits, not observed account entitlements. Record date, plan, dashboard values, region and effective settings again at execution.

| Source | Published constraint | Design and check |
|---|---|---|
| [Hobby terms](https://vercel.com/legal/terms) and [fair use](https://vercel.com/docs/limits/fair-use-guidelines) | Personal or non-commercial use. Excess use can pause access | Confirm hackathon purpose, ownership, sponsorship and intended use qualify. If uncertain seek clarification before hosting. No assumed uptime or automatic recovery |
| [Hobby allowances](https://vercel.com/docs/plans/hobby) | Monthly included usage of 4 active CPU hours, 360 GB-hours provisioned memory, 1 million function invocations, 1 million CDN requests, 100 GB fast data transfer and 10 GB fast origin transfer | Measure nested MCP, retries and streams separately. Track available balance before each cohort. Pause at a conservative local 80% ceiling or earlier if other usage competes |
| [Function limits](https://vercel.com/docs/functions/limitations) and [duration](https://vercel.com/docs/functions/configuring-functions/duration) | Node Hobby 300s default and max, 2 GB / 1 vCPU, standard bundle 250 MB uncompressed, 1,024 shared descriptors. Automatic scaling, no reserved concurrency assumed | Verify effective Node settings. Cap app time below platform and client limits. Bound hash concurrency, SQL pools, streams and fetches |
| [Payload rules](https://vercel.com/docs/functions/limitations) and [streaming](https://vercel.com/docs/functions/streaming-functions) | Default request and ordinary response 4.5 MB. Streamed response exception does not extend function duration | Avoid beta features. Test Node chunk delivery and aborts. 64 KiB application JSON guard, bounded output |
| [Runtime storage](https://vercel.com/docs/functions/runtimes) and [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) | Read-only runtime except 500 MB temporary scratch. Node 24.x supported | Pin tested runtime and keep all durable data off disk |
| [Project limits](https://vercel.com/docs/limits) | Hobby 100 deployments/day, one concurrent deployment, 45 min build, 100 MB CLI upload, 2,048 routes, 120s proxied request timeout, one-hour runtime logs | One project, one candidate Node entry. Keep same-origin requests bounded, distinguish external proxy limit from function deadline. Export sanitized evidence promptly |
| [Vite](https://vercel.com/docs/frameworks/frontend/vite), [Express](https://vercel.com/docs/frameworks/backend/express), [pooling](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package) | Static SPA routing, exported Express handler and reusable pool support are documented individually | Mixed project routing, streaming and nested calls still require a deployment test |
| [Neon](https://neon.com/pricing) | Free 100 CU-hours/month per project, 1 GB storage and 5 GB egress per project | Verify pooled and direct URLs, max connections, region, idle behavior, free allowance and existing usage |
| [Groq limits](https://console.groq.com/docs/rate-limits), [tool support](https://console.groq.com/docs/tool-use), [primary](https://console.groq.com/docs/model/qwen/qwen3.8-27b), [reserve](https://console.groq.com/docs/model/openai/gpt-oss-20b) | Free table lists qwen/qwen3.8-27b and openai/gpt-oss-20b at 10 RPM, 100 RPD, 8,000 TPM and 200,000 TPD each | Verify actual free access and headers. Use serial proposals. Reserve is via Groq only, no parallel-call dependency or automatic failover |
| [Ollama tag](https://ollama.com/library/qwen3:4b) and [official SDK](https://github.com/modelcontextprotocol/typescript-sdk) | Local qwen3:4b advertises tools. SDK v2 uses separate client/server packages | Record exact versions, tag digest, peer dependencies and observed protocol negotiation |

## Ordered probe checklist

### A. Inventory and safeguards

- [ ] Read prior review, approval scope and all current files. Record repository identity or absence. No public repo without dated unlock evidence and separate authorization.
- [ ] Run the following read-only commands in PowerShell. Missing components become findings. Do not print secrets or private environment values.

```powershell
Get-Location
Get-ChildItem -Force
git rev-parse --show-toplevel
git status --short --branch
git rev-parse HEAD
node --version
npm --version
psql --version
ollama --version
ollama list
Get-FileHash -Algorithm SHA256 -Path *.json,*.csv,README.md
```

- [ ] Compare six SHA-256 values against [Phase 0](PHASE_0_REVIEW.md). Confirm runtime, disk, memory, port conflicts and local database availability. Stop on fixture drift.
- [ ] Verify account plans, remaining usage and eligibility directly. No payment method additions, trial activation or paid integrations. Leave a redacted record, never account credentials.

### B. Isolated tooling and protocols

- [ ] In a future separate probe workspace inspect npm metadata before installing only authorized dependencies. Resolve compatible versions of TypeScript, Express, Zod, SDK client/server, Node transport, Inspector, Vite, pg, Drizzle and Vercel CLI. Pin lockfile. No global installs required.

```powershell
npm view @modelcontextprotocol/server version engines peerDependencies
npm view @modelcontextprotocol/client version engines peerDependencies
npm view @modelcontextprotocol/inspector version engines
npm view vite version engines
npm view express version engines
npm view zod version
```

- [ ] Record actual import paths and protocol matrix. Use a disposable eight-name schema fixture with synthetic responses only. Test stateless public-path transport locally using SDK and Inspector. Verify current request metadata and legacy initialization separately per [MCP contract](MCP_TOOL_SPECIFICATION.md).
- [ ] Test unauthorized, wrong origin, malformed JSON, mismatched protocol, JSON versus SSE, duplicate RPC IDs across callers, crossed credentials, cancellation and fresh invocation. Unit-test schema parsing and identity selection. Capture sanitized requests and responses.
- [ ] Ensure the probe cannot be mistaken for completed M1–M6. Prefix test UI with probe status and use short-lived test credentials.

### C. Resource and provider feasibility

- [ ] Local Ollama runs on loopback only. If tag is missing, confirm download authorization and free space before pulling. Run ollama show qwen3:4b and inspect reported tools. Record cold load, memory, tool schema compliance and latency.
- [ ] Check free Groq account model list, remaining organization limits and response usage headers. Use synthetic selection and ambiguity prompts. Exercise primary and reserve when entitled. Verify one valid typed proposal and reject deliberately invalid arguments in controller tests. Simulate quota failure without spending quota to exhaustion.
- [ ] Restrict providers to the approved free allowlist. No inference needed for SDK probe. If primary unavailable use only a tested, explicitly selected free Groq alternative. If neither qualifies mark hosted inference incomplete and continue independent checks locally.
- [ ] Verify Neon Free using an isolated test database. Confirm TLS, pool attachment, parameterized transaction rollback, concurrent row lock, timeouts, reconnect after idle, no idle queries. Test two simultaneous app contexts. Record connection counts and SQL latency. Do not expose connection URLs in command history.

### D. Vercel project experiment

- [ ] First test static Vite output with an exported Express Node entry and explicit routing before SPA fallback. Compare platform autodetection with explicit configuration only if needed. Candidate artifacts are probes/web, probes/api, temporary project manifest, lockfile and routing config. No application code is prescribed by this plan.
- [ ] Run local probe build, tests and platform emulation using the pinned CLI. With separate deployment authorization use an isolated free target, synthetic data, no production keys, no paid add-ons and no public repository requirement for the probe. Keep unrelated deployment protection intact.
- [ ] Record exact root, framework setting, Node version, install/build commands, output directory, function entry, route precedence, region, maximum duration, protection and env variable names. Verify via an external network without dashboard cookies.

| Probe | Pass observation |
|---|---|
| GET / and deep SPA link | HTML and hashed assets load, refresh works |
| GET /api/cart without credential | JSON 401, never the SPA |
| POST /api/eval/token | Probe returns only a token for each of two synthetic identical profiles. Check all four diets. Full persistence acceptance belongs to Phase 3 |
| POST /mcp | No bearer denied. Authorized Inspector and SDK enumerate eight exact names and parse typed fixture response |
| Internal client | Nested function calls fixed /mcp origin without recursive routing, lost headers or platform challenge |
| Stream and disconnect | First chunk arrives before completion. Abort releases resources. Resume sequence without duplicates |
| Isolation and recovery | Interleaved subjects remain separate, fresh invocation reads durable fixture, duplicate key returns one effect |
| Failure injection | Simulated model refusal leaves direct tools available. DB outage fails closed. Shortened timeout returns controlled failure |
| Cold/warm comparison | Capture cold module marker after fresh deploy and warm repeats. Record timings, status codes, bundle size and usage. Do not call an unconfirmed run cold |

Example safe HTTP probes after authorization, using a verified base URL in the environment. Use an SDK harness that keeps tokens in memory for authenticated calls.

```powershell
curl.exe -i "$env:PROBE_ORIGIN/health/live"
curl.exe -i "$env:PROBE_ORIGIN/api/cart"
curl.exe -i -X POST "$env:PROBE_ORIGIN/mcp" -H "Content-Type: application/json" --data "{}"
```

### E. Decision and stop

- [ ] Preserve sanitized version matrix, configuration, quota worksheet, timings, failure cases and cleanup inventory. Remove only authorized disposable resources. If deployment fails isolate route, SDK, proxy, protection and timeout causes with one-variable changes.
- [ ] If incompatible, capture minimal reproduction and compare unselected [Render Free](https://render.com/docs/free), including sleep, startup, free quota and eligibility. No switch without review. Missing authorization, unknown eligibility or missing public test leaves the gate open.
- [ ] Submit the [phase report](VERIFICATION_AND_ACCEPTANCE_PLAN.md). Stop before 1B. Probe success never substitutes for the real Phase 7 or Phase 12 evidence.
