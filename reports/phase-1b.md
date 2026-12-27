# Phase 1B review — Foundation and test infrastructure

**Phase 1 is ACCEPTED FOR LOCAL IMPLEMENTATION — HOSTED VERIFICATION PENDING.** The owner accepted local and Groq evidence and deferred hosted checks. Historical decisions in the original evidence remain dated findings. This change permits local foundation work only.

**31/31 root tests passed.** The owner installed 143 packages. Both subsequent root verification runs exited 0. No deployment or Phase 2 work took place.

## 1. Implementation summary

Three private npm workspaces share strict NodeNext settings. The server validates configuration. The web entry exercises the public schema package with a DOM marker. No routes, UI workflow, tool handlers, production policy, ingestion, database or controller were implemented.

## 2. Directory structure

```text
package.json, package-lock.json, .node-version, tsconfig*.json, biome.json, vitest.config.ts
.env.example, .gitignore
apps/server/src/environment.ts
apps/web/index.html, src/main.ts
packages/contracts/src/{index,primitives,catalogue,commerce,tools,http}.ts
packages/contracts/snapshots/*.json
tests/contracts/contracts.test.ts
tests/support/{fixtures,guards}.ts and corresponding tests
evals/oracles/groups.ts
scripts/{snapshots,boundaries,web,bundle,integrity}.mjs
reports/phase-1b-local/       supplemental adapters and logs
probes/phase-1/              existing independent probe
```

## 3. Change inventory

[File inventory and SHA-256](phase-1b-files.sha256) lists 61 files after formatting and verification. Six existing files changed for gate H and acceptance wording — IMPLEMENTATION_ROADMAP.md, DETAILED_IMPLEMENTATION_PLAN.md, VERIFICATION_AND_ACCEPTANCE_PLAN.md, PHASE_1_EXECUTION_PLAN.md, reports/phase-1.md and reports/risk-register.md. Remaining entries are new. This report and the inventory itself are additional new files. Generated dist and tool caches are excluded. [Pre-change baseline](phase-1b-baseline.json) holds 80 hashes. README.md is still the dataset README.

## 4. Dependency decisions

Windows x64, PowerShell 7, npm 11.13.0. System Node 24.17.0 can bootstrap installation. Use the optional pinned node-win-x64 24.24.0 for verification, consistent with Inspector compatibility. No machine-level switch. TypeScript 7.1.2, Vitest 5.1.2, Vite 8.4.5, React and React DOM 19.3.1, Express 5.3.0, Zod 4.6.7, official MCP client/server 2.6.0, Node types 24.19.5 and Express types 5.0.6 follow probe versions. Ajv 8.20.0 is now directly pinned for schema checks. Biome 2.3.8 is a new development dependency verified for lint and formatting. No probe upgrade. PostgreSQL, Drizzle, Supertest, Playwright and Inspector remain assigned to their applicable later gates. No production database package needed here.

Root lock v3 SHA-256 `E83E88B535AC3157CC8A2E077767B769CECA00084667F58A69191C32521F621A`. The root workspace excludes probes. Registry metadata resolution created a lock only. Clean installation is owner-controlled.

## 5. Contracts

Strict Zod objects define four diets, known and unfamiliar allergen labels, fixed-format catalogue IDs, UUIDs, opaque confirmation references, quantity, rating, spice, pricing, profiles, limits, menu, search, cart edits, quotes, placement variants, tracking, errors and stream events. INR wire numbers have at most two decimals and convert via decimal digits to branded integer paise in 0–2,147,483,647. Zero is valid. ID syntax cannot prove existence. Unknown allergy labels survive for future fail-closed enforcement.

The HTTP registry includes **POST /api/eval/token** with diet, allergens, city and budget and exactly `{"token":"..."}` on success. Browser quote events carry a display ID and exclude the confirmation capability. [Eight new snapshots](../packages/contracts/snapshots/) contain input/output schemas, names, descriptions and annotations. All eight are additions. In-memory SDK discovery returned search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order and cancel_order. Tests compare each to its snapshot and validate JSON examples independently with Ajv and Zod. Discovery callbacks throw if invoked. This proves discovery compatibility only.

## 6. Test infrastructure

Independent readers parse the original JSON and single-line v1 CSV records including escaped quotes and empty fields. Oracle groups preserve expected objects and segregate conditional cases. A controlled clock and deterministic UUIDs avoid global overrides. Test database configuration requires test mode and exactly the dedicated loopback endpoint in .env.example. It rejects conflicting connection variables and returns fixed parameters without opening sockets. Metric logging projects safe scalar fields only. Tests use synthetic markers. No environment file is required. Never provide live credentials to tests.

## 7. Traceability

| Requirement | Implementation | Check |
|---|---|---|
| Reproducible workspaces | Root and workspace manifests, lock, strict configs | integrity, typecheck, build |
| HTTP, tools, JSON parity | contracts/src and snapshots | tests/contracts, SDK discovery |
| Original fixture expectations | tests/support/fixtures and evals/oracles | fixtures.test, integrity |
| Configuration and isolation | environment.ts and guards.ts | guards.test |
| Client safety | boundaries, web and bundle scripts | lint and build |
| Hosted deferral | revised plans, risk register and Phase 1 report | checkpoint H |

## 8. Commands and gate status

PASS means observed success within the stated scope. FAIL means observed failure. BLOCKED indicates an unmet dependency. DEFERRED means explicitly postponed. NOT RUN means no execution. A dash means no exit code.

| Command from root | Exit | Result |
|---|---:|---|
| npm install --package-lock-only --ignore-scripts --no-audit --no-fund | 1 then 0 | Initial DNS FAIL, metadata retry PASS |
| npm install --package-lock-only --offline --ignore-scripts --no-audit --no-fund | 0 | PASS final lock |
| npm run test:integrity | 0 | PASS baseline and direct lock pins only |
| node scripts/boundaries.mjs | 0 | PASS source and negative controls |
| node --import ./reports/phase-1b-local/resolve.mjs scripts/snapshots.mjs | 0 | PASS |
| ./probes/phase-1/node_modules/.bin/tsc.cmd --noEmit -p reports/phase-1b-local/tsconfig.json | 0 | PASS supplemental strict check |
| ./probes/phase-1/node_modules/.bin/tsc.cmd -p reports/phase-1b-local/contracts.json | 0 | PASS JS and declarations |
| ./probes/phase-1/node_modules/.bin/tsc.cmd -p reports/phase-1b-local/server.json | 0 | PASS server emit |
| ./probes/phase-1/node_modules/.bin/vitest.cmd run --config reports/phase-1b-local/vitest.config.mjs | 0 | PASS supplemental |
| node --import ./reports/phase-1b-local/resolve.mjs reports/phase-1b-local/web.mjs | 0 | PASS supplemental Vite |
| node scripts/bundle.mjs | 0 | PASS after successful build |
| npm ci --include=optional --ignore-scripts --no-audit --no-fund | 0 | PASS owner transcript |
| npm run verify including typecheck, lint, format:check, build, test:contracts, test:support and installed integrity | 0 | PASS |
| npm run verify with all three dist directories moved aside | 0 | PASS clean rebuild |

[Root verification](phase-1b-local/root-verification.txt) and [clean rebuild](phase-1b-local/clean-build.txt) used root Node 24.24.0 and npm 11.13.0. The owner ran the clean installation. I reused it and moved previous outputs under an ignored node_modules backup before rebuilding. No second checkout or machine was tested. No lifecycle initialization was needed for these commands.

The initial owner verification exited 0 with 23 informational Biome useTemplate suggestions. Targeted style fixes updated nine files. Formatting and both subsequent runs passed without diagnostics.

Supplemental commands used the existing probe Node 24.24.0 on the session PATH and explicit resolution adapters. They do not exercise npm workspace links or Biome. [Test log](phase-1b-local/vitest.txt) · [Build log](phase-1b-local/build.txt). Successful tsc emitted no diagnostics.

## 9. Test counts

Three files passed. 14 contract tests, 5 fixture tests and 12 support/guard tests passed. These include one SDK discovery test, eight per-tool round trips and five cross-contract cases. No hosted checks or production tool calls count toward this total.

## 10. Negative cases

PASS for unexpected ownership on every tool input and output, nested ownership, wrong token shape, invalid diet and blank allergens, malformed IDs, invalid quantities, missing edit versions, incompatible placement branches, invalid order status, browser confirmation leakage, extra error detail, negative and fractional paise, sub-paise amounts, nonfinite values and overflow. Also passed decimal round trips including ₹1.15 and the maximum, forbidden database targets, conflicting PG settings, invalid provider settings, nested secrets and getters.

## 11. Dataset and probe integrity

All six original files match baseline including README.md. All 120 restaurant IDs and 3,000 dish IDs are sequential, 25 per restaurant. Both CSV representations match every JSON field under v1 serialization. Observed 430 spice-zero dishes and eight atypical descriptions. All 40 intent IDs match the 13 text groups and preserved expected objects. No outcome edits. The 74 unchanged hashes include probe sources, manifests, lock and previous evidence. Probe lock SHA-256 `1863ba521e25b06621221fa8b45fe9d456420eab3a967bd4576317021b258eeb`. Installed package contents were not individually rehashed.

## 12. Security and bundle review

Source checks reject server imports, dynamic imports and environment access in the current client-safe source. Vite disabled env-file loading, used synthetic canaries and inspected emitted module paths. 105 transformed modules, two output files, 98.23 kB JS. The emitted entry sets data-diet-count. No flagged database modules, server markers or canaries. Static scans cover specified patterns only. The DB guard cannot establish the identity of a future process listening on loopback. Require disposable database identity verification before later destructive operations. No DB client is involved today.

## 13. Failures and fixes

The first mapped compiler configuration needed explicit declaration paths. SDK generic inference then rejected the heterogeneous tool registry (tsc 2). Widening only registration schema references to the common Zod object type preserved concrete public types and runtime schemas. Initial Vitest exit 1 had 29 passes and two CSV failures from whole-number ratings serialized as 4.0. The independent comparison now renders numeric ratings to one decimal. Full rerun passed. Vitest created a cache-only node_modules folder. Integrity now checks the installation marker and verify explicitly requires installed pins. Direct Vite resolution failed before workspace linking (exit 1). The supplemental adapter maps compiled contracts and existing Zod explicitly. Partial output from the failed build was excluded. The subsequent successful build passed graph and artifact checks.

## 14. Limitations and checkpoint H

Neon Free, Vercel Hobby eligibility and public HTTPS checks are DEFERRED. Open H after local Phase 7 core MCP and close before final hosted evaluations or release. Obtain separate approval before provisioning or deploying. Verify pooled TLS, transactions, recovery, quotas, routing, external clients, authentication, isolation, nested MCP, streaming cleanup, timeouts and cold starts. Hosted inference remains Groq Free qwen/qwen3.8-27b with reasoning_effort none. GPT-OSS 20B is experimental only. Ollama qwen3:4b stays local. No automatic paid fallback.

## 15. Acceptance checklist and owner commands

- [x] Baseline, contracts, eight snapshots, SDK discovery and deterministic infrastructure
- [x] Supplemental compile, tests, build and artifact review
- [x] Owner installation, installed dependency validation and clean root verification
- [x] Biome formatting and lint
- [x] Independent review and conditional owner approval for Phase 2

No rerun is needed. For future reproduction run from PowerShell 7 on Windows x64. Use a new terminal without live database variables or provider keys. No need to reinstall probes. The first command targets the project root. npm ci replaces only the workspace installation and installs optional native binaries without lifecycle scripts. Leave the probe directory alone.

```powershell
Set-Location -LiteralPath 'E:\Project\India ai open\1797832421911-twiggy_genie_v1\twiggy_genie_v1'
npm ci --include=optional --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Root installation failed' }
$env:Path = "$(Resolve-Path .\node_modules\node-win-x64\bin);$env:Path"
node --version
npm --version
npm run format
if ($LASTEXITCODE -ne 0) { throw 'Formatting failed' }
npm run verify
$LASTEXITCODE
```

Expect Node v24.24.0 and npm 11.13.0. PATH changes only in this terminal. Format applies the first Biome pass to configured foundation source files, so source hashes may change. Verify chains typecheck, lint and boundaries, format:check, three builds and bundle inspection, test:contracts, test:support and test:integrity with installed checking forced. Expect 14 and 17 tests, 74 unchanged hashes, installed versions checked true and final 0. A missing native binary or failed check remains open. Keep the first error and avoid enabling arbitrary installation scripts. Do not regenerate snapshots to conceal differences.

For independent reproduction use a fresh local copy of the formatted sources including original fixtures, baseline, probe sources and evidence, excluding node_modules, dist, caches, .env secrets and runtime state. Repeat the block without npm run format. Require exit 0 without changes to sources, lock or snapshots. Retain redacted console output for review.

## 16. Phase 2 readiness

Local technical gates passed. The owner authorized Phase 2 upon acceptance. Ownership, backend diet/allergen/budget enforcement, snapshot-bound five-minute single-use approvals, additional approval above ₹2,000 and transaction-level stale-turn protection remain future implementation obligations.

Final review reran npm run verify (exit 0, [acceptance log](phase-1b-local/acceptance.txt)). All 31 assertions grouped as tests passed, all 61 inventory hashes matched, eight SDK descriptors agreed with the approved shapes and the token response was strict. The guard suite rejected unsafe targets. No secret pattern matches in inventoried files or flagged bundle content. No Git repository exists. Ignore rules and scans cannot guarantee future commit safety. Scope was foundation only. The inventory and lock hash are historical after Phase 2 changes.

PHASE 1B ACCEPTED
