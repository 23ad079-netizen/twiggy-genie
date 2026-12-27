# Twiggy Genie | Phase 1 implementation report

**Scope** Environment, SDK, model and hosting feasibility only. Workspace date 22 December 2026. Continuation after the user installed locked packages and Qwen3. Only Groq inference and model discovery used live providers. Database, Vercel and MCP integration evidence is local. No external provisioning or deployment permission was granted. No Phase 1B work or public repository.

## Identity and evidence

Working root is E:\Project\India ai open\1797832421911-twiggy_genie_v1\twiggy_genie_v1. Git 2.53.0.windows.2 returned 128 outside a repository. Branch, commit, remote, deployment ID and Git diff are unavailable. Baseline comprised the 14 planning files and six original dataset files. See [previous file manifest](evidence/files-current.json) and [hosted-probe revision](evidence/files-groq.json) for SHA-256 identities of inputs and probe sources, excluding disposable cluster files and this report.

- [Versions and SDK decision](compatibility.md) · [quota worksheet](quota-worksheet.md) · [open risks and account setup](risk-register.md)
- [Baseline evidence](evidence/baseline.json) · [model evidence](evidence/ollama.json) · [PostgreSQL evidence](evidence/postgres.json) · [simulated fault evidence](evidence/faults.json)
- [Phase 1 checklist](../PHASE_1_EXECUTION_PLAN.md) · [verification protocol](../VERIFICATION_AND_ACCEPTANCE_PLAN.md) · [approved architecture](../ARCHITECTURE.md)

## Implementation inventory

All probe files are under [probes/phase-1](../probes/phase-1). No application features or original data changes. Updated planning text in AGENT_DESIGN.md, ARCHITECTURE.md, API_SPECIFICATION.md and EVALUATION_PLAN.md, plus the reports.

| Files | Role |
|---|---|
| [package.json](../probes/phase-1/package.json), [package-lock.json](../probes/phase-1/package-lock.json), tsconfig.json, .gitignore, .vercelignore | Isolated lock, TypeScript configuration and excluded secrets, logs and local database files |
| [api/index.ts](../probes/phase-1/api/index.ts), auth.mjs, schemas.mjs, fixtures.mjs | Exported Express app, isolated SDK transports, eight typed fixture tools, short-lived synthetic bearer, stream and nested call |
| index.html, main.jsx, vercel.json | Vite React probe UI, deep link and candidate routing. vercel.local.json and routes.mjs exercise the unlinked developer CLI. No actual commercial functions |
| [verify.mjs](../probes/phase-1/verify.mjs), probe.test.mjs, run-local.ps1 | Executed SDK and Inspector transcript generator, Supertest and Vitest checks, local orchestration |
| baseline.mjs, degrade.mjs | Executed dependency-free HTTP, fixture and fault checks |
| [models.mjs](../probes/phase-1/models.mjs), groq.mjs | Local Ollama diagnostic and explicitly gated Groq Free probe |
| [postgres.mjs](../probes/phase-1/postgres.mjs), pool.mjs | Disposable local SCRAM-protected cluster, CLI transaction probe and executed pg/Drizzle pool tests |

Synthetic tools return fixture identity and isolated context only. No production profile persistence, checkout logic, real orders or production contracts. The temporary synthetic token validates shape and ownership identity only. No application-grade revocation claim.

## Execution ledger

Commands below run from the probe directory unless noted. A zero is an actual completed command or successful assertion group. A dash means no applicable exit code or an operation not executed. A blocked row is not a pass. Combined environment checks had mixed command statuses, so observational rows identify the observed value without assigning invented individual exit codes.

| ID | Action and expectation | Actual evidence | Status / exit |
|---|---|---|---|
| E01 | Root Get-Location, Get-ChildItem -Force, PSVersionTable and OS version. Identify baseline | Correct root, 14 planning and six data files, NT 10.0.26200, PowerShell 7.6.9 | PASS / — |
| E02 | git --version and git status --short --branch. Record identity or absence | CLI installed, not a Git repository | PASS / status 128 expected |
| E03 | node -v, npm -v, psql --version, docker --version. Verify tools | 24.17.0, 11.13.0, 18.4, 29.10.2. Docker daemon not needed | PASS / — |
| E04 | node os memory and Get-PSDrive C,E. Check capacity | 16,395,853,824 total RAM bytes, 3,931,381,760 free at first sample. C free 37,079,678,976 bytes and E free 16,790,884,352 | PASS / — |
| E05 | nvidia-smi and Get-PnpDevice -Class Display. Confirm usable RTX | NVIDIA query denied, RTX 3050 Laptop GPU status Unknown, AMD Radeon 740M OK. VRAM not independently measured | BLOCKED / — |
| E06 | Environment names only and Vercel config inventory. Identify provider access | No matching Groq, Neon, DATABASE_URL or Vercel variables identified. No usable Vercel CLI identity established. Does not rule out browser accounts | BLOCKED / — |
| E07 | npm view and HTTPS GET public hosts. Establish outbound access | Sandbox ENOTFOUND, authorized outside-sandbox checks returned HTTP 200 for npm registry, api.groq.com, vercel.com and neon.com. No account proof | PASS / retry 0 |
| D01 | node baseline.mjs. Compare all six SHA-256s and exact ID range | Every hash matches Phase 0, IDs 1–40 unique and ordered | PASS / 0 |
| D02 | node baseline.mjs. Compare fixture names against MCP document | Exact ordered eight-name array in evidence. Discovery still pending | PASS / 0 |
| P01 | npm view and registry metadata. Check public versions and engines | Matrix recorded, Inspector requires newer patch | PASS / 0 |
| P02 | npm install --package-lock-only --ignore-scripts --no-fund --no-audit --fetch-retries=1. Generate metadata lock without packages | 644 entries, host engine warning, no node_modules | PASS / 0 |
| P03 | Compare installed package metadata with lock and isolated Node path | 283 matched, 19 direct entries, v24.24.0. esbuild smoke transform succeeded | PASS / 0 |
| P04 | npm run check and npm run build | TypeScript no errors, Vite 14 modules, production bundle 219.73 kB | PASS / 0 |
| A01 | Earlier node baseline.mjs. Four diets and duplicate valid profile | Five distinct synthetic identities via Node HTTP only | PASS / 0 |
| A02 | Earlier baseline malformed credentials and invalid profiles | Three 401 and four 400 assertions | PASS / 0 |
| M01 | npm test. Real Express, profile shape, origins, expired/invalid bearer, authenticated GET and malformed requests | 3/3 Vitest and Supertest cases passed | PASS / 0 |
| M02 | npm run verify. SDK tools/list and tools/call | Eight typed names × two users, JSON and SSE, unique contexts, text/structured parity | PASS / 0 |
| M03 | Same harness. Negative protocol and Inspector interoperability | Initial modern negotiation failed exit 1. Corrected and reran both eras, negative argument and unknown tool assertions passed | PASS / 0 |
| M04 | Same harness. Nested call, stream interrupt and cleanup | Subject matched, first chunk before completion, no remaining direct transports or streams | PASS / 0 |
| L01 | node models.mjs. Verify exact model and digest via Ollama | qwen3:4b, digest 359d7dd4bcdab3d86b87d73ac27966f4dbb9f5efdfcc75d34a8764a09474fae7 | PASS / API 200 |
| L02 | Normal chat and unavailable model | Paneer Butter Masala, 33,349 ms, missing model HTTP 404 | PASS / HTTP 200 and expected 404 |
| L03 | Tool calling and local rejection | get_menu R001, 59,209 ms. Local argument guard rejected wrong ID | PASS / HTTP 200 |
| L04 | Structured response via node models.mjs --structured-only | Initial chat parse failed exit 1. Schema generation returned quantity 2, dish dosa in 9,103 ms | PASS / retry 0 |
| L05 | Ollama residency | 2,882,021,620 bytes, size_vram 0. Not peak use | PASS / API 200 |
| G01 | node --env-file=.env.local groq-status.mjs. Verify availability | HTTP 200, three active IDs, user confirms Free. Actual response limits in worksheet | PASS / 0 |
| G02 | node --env-file=.env.local compare.mjs batch. Seek six matching proposals per candidate | Both arrays valid, just one exact each. Abandoned cross-case batching | FAIL / command 0 |
| G03 | node --env-file=.env.local isolated.mjs. Compare one independent request per scenario | Qwen 6/6. GPT 3/6, A missed quantity and D/E tool_use_failed. Stopped at D, resumed missing rows only after reviewing error handling | Qwen PASS, GPT FAIL / initial 1, resume 0 |
| G04 | node quota-check.mjs. Simulate 429 while exercising Express and real MCP client | One mock call, Retry-After 60, zero retries, cart 200, eight names, same-owner view_cart and empty counters after close | PASS / 0 |
| G05 | node compare-results.mjs and npm test. Regrade persisted outputs, compare prompts and run regressions | All twelve isolated records rechecked, both candidates received identical prompts and schemas per case. Vitest 3/3 | PASS / 0 |
| G06 | Optional 120B | API listed active. No inference needed because one model passed isolated cases | SKIPPED / — |
| V06 | node teardown.mjs. Invoke installed Vercel Node builder and request shutdown | Four real local worker probes exited without 30s warning | PASS / 0 |
| V07 | node teardown.mjs --control. Compare slow and bounded cancelled responses | Long response reproduced warning, short did not. Mechanism demonstrated, historical cause unresolved | PASS / 0 |
| DB01 | Get-Service and pg_isready. Check existing server without unrelated SQL | Running postgresql-x64-18 accepting on 5432 after sandbox retry. Original service untouched | PASS / — |
| DB02 | node postgres.mjs. Isolated local connection, PREPARE, commit and rollback | p1_probe role, committed 7, rolled back update left 7 | PASS / 0 |
| DB03 | Same run. Concurrent sessions, no dirty reads and lock timeout | Reader saw 7 during uncommitted update. 200 ms row lock timeout, writer exit 0, retry saw 9 | PASS / 0 |
| DB04 | Same run. Temporary outage, restart and recovery | Stopped isolated server, connection failed as expected, restart retained 9, final shutdown | PASS / 0 |
| DB05 | node postgres.mjs --pool. Driver, Drizzle, exhausted pool timeout, failure release and idle eviction | Drizzle passed, third pool borrower timed out, post-error reuse and idle reconnect passed | PASS / 0 |
| DB06 | Verify Neon Free account, region, connection URLs and authorization | No verified entitlement or authorized disposable project | BLOCKED / — |
| DB07 | Neon transactions, pool, idle suspension and recovery | No connection attempted. Requires isolated approved target and hosted-specific harness | NOT RUN / — |
| V01 | npm run build and local Vercel CLI route matrix | [Explicit-builder routes](evidence/routes.json) and [emulated MCP](evidence/vercel-local.json) verified. Default config unproven | PASS / local 0 |
| V02 | node degrade.mjs. Native HTTP first chunk, cancellation and timeout | First chunk 7.88 ms, close observed, 100 ms timeout aborted. Local native HTTP only | PASS / 0 |
| V03 | Confirm personal Hobby eligibility and dashboard quotas | No verified account, plan or separate provisioning approval | BLOCKED / — |
| V04 | Public HTTPS, Inspector, SDK, nested headers, SPA routes and cold/warm timings | No deployment, no public URL | NOT RUN / — |
| V05 | Host streaming, actual timeout, durable recovery, connection count and quota deltas | No hosted evidence | NOT RUN / — |
| S01 | Full intent evaluation and Phase 1B | Deliberately outside authorization | SKIPPED / — |

## Corrective actions and current results

**Installation.** The user ran npm ci --include=optional --ignore-scripts --no-audit --no-fund successfully. Lock SHA-256 stayed 1863BA521E25B06621221FA8B45FE9D456420EAB3A967BD4576317021B258EEB. Node 24.24.0 from the probe's optional Windows package was placed ahead of the system 24.17.0 for verification. [Version comparison](evidence/installation.json) and [command summaries](evidence/regression.json) confirm local compatibility. No global package, lifecycle rebuild or system Node change. Vercel's builder cache is independent of npm ci.

**Express, SDK and Inspector.** [First run](evidence/initial-inspector-failure.json) exited 1 after the SDK calls. The legacy stateless transport could not negotiate Inspector's pinned 2026-07-28 server/discover flow. Adopted the official SDK's isLegacyRequest classification and createMcpHandler + toNodeHandler for modern traffic, preserving the classic transport for the legacy protocol. Both use the same eight-tool factory. Inspector now uses an in-memory secret store and temporary synthetic configuration removed in finally. No server downgrade. [Final direct transcript](evidence/sdk-inspector.json) is an assertion log, not a wire dump. No credentials are recorded.

The direct Express run checked health, bearer and Origin denials, malformed JSON, invalid arguments, unknown tools, negotiated 2025-11-25, 202 notification and expected 405 GET. Two interleaved SDK clients executed all eight tools each via JSON and SSE. Assertions required unique contexts, correct subject and identical structured and text values. Inspector CLI separately listed eight tools and invoked view_cart in each era. The nested caller preserved identity. A partial stream was cancelled and active transport and stream counters returned to zero. Neither a full order nor profile persistence is part of this probe.

**Local database.** [Pool evidence](evidence/pool.json) repeats the original nine PostgreSQL assertions and adds a Drizzle parameterized query, two-connection saturation with third borrower timeout, recovery from SQL error and idle eviction to zero followed by reconnection. Temporary loopback database only, Vercel pool helper attached. No Neon connectivity claim. Earlier failed attempts used an unsupported stdin password path and overlapping port. The corrected serial run passed. Stopped temporary clusters remain ignored.

**Qwen3.** [Initial 80-token attempt](evidence/qwen3-initial.json) exited 1, missing a tool proposal. At 768 output tokens and separate thinking, [chat and tool](evidence/qwen3-chat.json) succeeded, but parsing structured chat returned unexpected end of JSON and that combined run exited 1. The [structured-only retry](evidence/qwen3.json) used raw generation with a JSON schema, verified the same digest and retained the prior successful chat readings. Results are from separate requests. See [worksheet](quota-worksheet.md). No claim that unconstrained responses always parse or that the GPU was active.

**Vercel.** The native Vercel CLI 69.7.0 startup failed inside the sandbox on a cache hardlink. The normal host retry reached a Windows symlink EPERM inside the managed builder graph. No Windows permissions were changed. An unlinked [local-only config](../probes/phase-1/vercel.local.json) pinned @vercel/node 43.0.0 and @vercel/static-build 40.0.0. The CLI initialized its ignored .vercel/builders cache and required an @now/build-utils alias. The Windows junction points only to the local @vercel/build-utils 15.16.0. The platform loaded no linked project or cloud environment.

The first local emulator run passed both SDK and Inspector paths and nested routing. An additional [asset check](evidence/routes-initial.json) caught an HTML response for a JavaScript asset after a concurrent rebuild changed the bundle hash. Removed the wildcard fallback, explicitly mapped root and the deep link, and restarted with the emulator's own Vite build. Avoid changing dist from a second process during these tests. Two long-running local function warnings occurred during the initial run. The final [route run](evidence/routes.json) passed both HTML pages and their application/javascript bundle, API JSON errors, successful token and authenticated cart, health endpoints, same-user nested call (9,655 ms) and stream cancellation. Two health requests showed distinct boot IDs, both Node 24.24.0. The [final local regression](evidence/vercel-local.json) also passed 16 calls, current and legacy Inspector and interrupted streaming, exit 0. First stream chunk was observed at 2 ms direct and 2,457 ms emulated. A 30-second function warning recurred in the final emulator session despite passing client assertions. Direct cleanup counters passed, but the emulator did not prove prompt function teardown. Investigate request lifetime and keep-alive handles before assuming hosted resource usage. Emulator stopped intentionally via Ctrl+C after testing. Public execution limits and cold starts remain independent open gates.

## Hosted model comparison and local teardown investigation

**Decision.** Retain configurable Groq Free qwen/qwen3.8-27b with reasoning_effort none for the hackathon demo. GPT-OSS 20B low was quicker at the median but missed an explicit quantity and failed to produce two edit proposals. Treat it as an experimental alternative, not automatic fallback. All calls were synthetic proposals with no commerce execution. No live 429 induced. No Qwen model downloads, GPU configuration or new dependency installation. See [quota and case results](quota-worksheet.md), [discovery](evidence/groq-status.json), [combined](evidence/groq-batch.json), [isolated](evidence/groq-isolated.json), [recomputed summary](evidence/model-summary.json) and [controlled outage](evidence/quota-check.json).

The run recorded one model list and 14 completion attempts. Local confirmation and observed quota headers are consistent with Free, without independent dashboard or billing verification. No reported reasoning number for Qwen. The test changed schema and isolation together, so the result does not establish how much either change contributed. Two GPT errors have no usage counts. Only completed provider replies were graded as schema-valid. These six synthetic cases are not the M6 run.

**Local builder.** Inspected installed @vercel/node 43.0.0 dist/dev-server.mjs. The shutdown clock at lines 1262–1268 waits on both the waitUntil queue and server.onExit, which delegates to server.close. The streaming bridge pipes a response through an inner HTTP server. The warning text alone cannot tell which resource was outstanding. [Real worker trials](evidence/teardown.json) used the installed builder via IPC on loopback and the existing Express entry. Health, synthetic view_cart, completed stream and cancelled stream shutdown took 28, 36, 40 and 3,528 ms respectively. No warnings.

[Controlled trials](evidence/teardown-control.json) used the same builder with a synthetic non-MCP response and no waitUntil. Cancelling after the first event with a 35s source timer reproduced the warning at 30,039 ms. With a 1.5s timer the worker exited in 4,528 ms without warning. This isolates one possible mechanism, delayed inner-response teardown after downstream cancellation. It does not prove the original warning's cause. A zero exit in the long control reflects the builder timeout resolving, not successful early cleanup. Preserve abort propagation and response deadlines. Proposed 20s tracking windows with history replay are a precaution for later implementation. Validate with the real host.

**Added probe sources.** groq-status.mjs, compare.mjs, model-cases.mjs, isolated.mjs, compare-results.mjs, quota-check.mjs, teardown.mjs and shutdown-control.mjs. Use node compare-results.mjs for offline audit. Live commands require an approved Free account, and existing evidence prevents automatic repeat calls. The controller design in [AGENT_DESIGN.md](../AGENT_DESIGN.md) targets zero calls for deterministic actions and one or two for natural language. Deployment remains the owner's deferred step. No hosted state recovery, public routing, database or external client evidence is claimed.

## Reproduction on this machine

Run from probes/phase-1 in PowerShell 7. The isolated runtime applies to the current terminal only. No need to reinstall. The full local script also refreshes earlier diagnostic evidence. Prefer individual commands below when only a subset changed.

```powershell
$env:Path = "$(Resolve-Path node_modules/node-win-x64/bin);$env:Path"
node --version
npm run check
npm run build
npm test
npm run verify
node postgres.mjs --pool
node models.mjs
```

For emulator checks, keep the existing builder cache and use a fresh synthetic signing secret. Do not run the build command again while the emulator is active.

```powershell
$env:VERCEL_TELEMETRY_DISABLED = '1'
$env:PROBE_SECRET = node -p "require('crypto').randomBytes(32).toString('hex')"
$env:PROBE_ORIGIN = 'http://127.0.0.1:3100'
node node_modules/vercel/dist/vc.js dev --local --listen 127.0.0.1:3100 --local-config vercel.local.json
```

In a second terminal with the same isolated Node path, run node routes.mjs then node verify.mjs http://127.0.0.1:3100. Stop the emulator afterwards. The checked-in candidate vercel.json and public hosting have not been validated by the local override.

## Review and next steps

See [account steps and risk register](risk-register.md) for Groq, Neon, Vercel, evaluator questions and the Phase 8 requirement to enforce stale-turn fences inside Commerce transactions. M1 and M3 synthetic transport gates have local evidence. M2 has disposable SQL evidence. M4 has hosted and local proposal evidence only. M5 probes cover boundary negatives and M6 only fixture identity and quota planning. No hosted SQL, deployment, public repository, billing activation or Phase 1B work. Hosted evidence is still pending. The earlier gate decision below was subsequently revised by the owner.

Historical verdict before owner review: INCOMPLETE.

## Mandatory hosted checkpoint H

Phase 1 status is **ACCEPTED FOR LOCAL IMPLEMENTATION — HOSTED VERIFICATION PENDING** by explicit owner decision. This overrides the earlier rule that missing hosted evidence blocks local development. It grants Phase 1B only. Each later phase still requires independent review and explicit authorization.

Open H after the Phase 7 core MCP server is locally verified. Local Phases 8 and 9 may proceed on their own approved gates. Close H before final hosted evaluations in Phase 10 or any release. Obtain separate approval before provisioning or deploying. No billing, paid fallback or public repository without unlock evidence and authorization.

- Verify Neon Free plan, region and limits, scoped TLS access, pooling, transactions, restart and persisted recovery.
- Verify personal/non-commercial Vercel Hobby eligibility and allowances. Test a separately authorized deployment for SPA/API precedence, evaluator token and public /mcp.
- From an external network test both clients, authentication and revocation, isolation, all eight tools, streaming, nested calls, cancellation, timeouts, connection recovery and cold/warm behavior.
- Require a reviewed evidence report with deployment identity, quotas, redacted transcripts and failure/recovery results. Until then DB06–07 and V03–05 are DEFERRED, never passed. Failed H blocks hosted evaluation and release.

ACCEPTED FOR LOCAL IMPLEMENTATION — HOSTED VERIFICATION PENDING
