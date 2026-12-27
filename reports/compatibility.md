# Phase 1 compatibility matrix

Windows x64, 22 December 2026 by workspace clock. The registry lookup, lockfile resolution and runtime tests are different evidence. **User installed via npm ci --include=optional --ignore-scripts --no-audit --no-fund.** All 283 installed lockfile paths match their locked versions. The [lockfile](../probes/phase-1/package-lock.json) has 644 entries including its root. SHA-256 1863BA521E25B06621221FA8B45FE9D456420EAB3A967BD4576317021B258EEB. The lock digest is unchanged. See [installed versions](evidence/installation.json) and [regression run](evidence/regression.json). [Manifest](../probes/phase-1/package.json).

| Component | Observed or locked version | Compatibility evidence |
|---|---|---|
| Windows / PowerShell | NT 10.0.26200 / 7.6.9 | Windows 11 build family, PowerShell commands executed |
| Git / Docker CLI | 2.53.0.windows.2 / 29.10.2 | CLI only, no repository or Docker engine needed |
| Node / npm | v24.17.0 / 11.13.0 | Baseline and diagnostic scripts executed. Inspector engine mismatch |
| node-win-x64 | 24.24.0 | Published 24.x patch, locked as optional Windows binary, no system change. Verified effective runtime for SDK, CLI and Inspector |
| TypeScript / @types/node / @types/express | 7.1.2 / 24.19.5 / 5.0.6 | tsc --noEmit passed. @types/node resolved from major 24 |
| Express | 5.3.0 | Supertest and real HTTP passed |
| React / react-dom | 19.3.1 / 19.3.1 | Matched and bundled successfully |
| Vite | 8.4.5 | Production build passed |
| Zod | 4.6.7 | Input and output validation passed |
| @modelcontextprotocol/server and client | 2.6.0 each | Node ≥20. Official v2 packages, 16 SDK calls per environment |
| @modelcontextprotocol/node | 2.1.3 | Legacy transport and modern Node adapter both passed |
| @modelcontextprotocol/inspector | 2.20.0 | Requires ^22.23.4 or ^24.22.1 or ≥26.12.1. npm warned EBADENGINE on host |
| @modelcontextprotocol/sdk | 1.32.3 | Registry alternative only. No SDK v2 incompatibility demonstrated, no downgrade |
| PostgreSQL | 18.4 | Real psql, pg_ctl and initdb probe succeeded |
| pg / drizzle-orm | 8.23.1 / 0.45.4 | Lock resolved. Parameterized query and pool tests passed |
| Vitest / Supertest | 5.1.2 / 7.3.2 | Vitest accepts Vite 8 and Node 24. 3/3 passed |
| vercel / @vercel/functions | 69.7.0 / 4.0.7 | Node ≥22. Local CLI and pool attachment passed |
| Ollama | 0.40.25 | Service live. qwen3:4b confirmed, normal/tool/JSON tests passed |

Registry evidence came from HTTPS package latest metadata, npm view and npm resolution. npm ci warned because the parent system Node was 24.17.0. Prepending node_modules/node-win-x64/bin to this process only resolved the runtime mismatch. npm ls reported some optional or bundled entries as extraneous including esbuild and tsx. Direct inspection of package-lock paths found zero installed version mismatches. No dependency removal warranted.

Only Inspector and esbuild had install hooks among installed lock entries. Inspector's published postinstall skips dependency installs under node_modules. Its CLI passed both protocol modes. esbuild transformed a TypeScript sample using its installed platform binary. No npm rebuild, global installation or lifecycle re-enablement was needed. Vercel's separate builder cache needed Windows initialization, documented in the [report](phase-1.md).

## Official interface references

The [SDK migration guide](https://ts.sdk.modelcontextprotocol.io/v2/migration/upgrade-to-v2), [Node transport](https://ts.sdk.modelcontextprotocol.io/v2/api/%40modelcontextprotocol/node/streamableHttp.html), [client](https://ts.sdk.modelcontextprotocol.io/v2/clients/connect) and [Inspector CLI](https://modelcontextprotocol.io/docs/tools/inspector/cli) informed the probe. [Vercel Express](https://vercel.com/docs/frameworks/backend/express), [Vite](https://vercel.com/docs/frameworks/frontend/vite) and [runtime limits](https://vercel.com/docs/functions/limitations) describe separate capabilities. Local explicit builds passed SDK and Inspector. Default native cache and the hosted routing configuration remain unproven.

## Hosted inference and local builder addendum

| Provider and ID | Availability evidence | Decision |
|---|---|---|
| Groq qwen/qwen3.8-27b | API active, 131,072 context, 16,384 max output, preview. None effort, 6/6 exact isolated proposals | Configurable demo default only |
| Groq openai/gpt-oss-20b | API active, 131,072 context, 65,536 max output, production. Low effort, 3/6 exact, two HTTP 400 tool failures | Experimental alternate, no automatic failover |
| Groq openai/gpt-oss-120b | Listed active, 131,072 context, 65,536 max output, production | No completion request needed, inference entitlement not tested |
| Local Ollama qwen3:4b | Previous local checks preserved | Development and offline evaluation only |

See [account response](evidence/groq-status.json), [performance](quota-worksheet.md), [model status](https://console.groq.com/docs/models) and [reasoning options](https://console.groq.com/docs/reasoning). Local Vercel Node builder 43.0.0 shutdown controls show a warning can occur without application waitUntil. Hosted behavior remains unknown.
