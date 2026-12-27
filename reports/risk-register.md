# Phase 1 risks and unblock steps

| ID | Gate | Owner and next action |
|---|---|---|
| B1 | Closed locally | User installed dependencies. Version comparison and executable checks passed. No repeat npm ci needed |
| B2 | Closed locally | Local Node 24.24.0 ran Inspector 2.20.0 in modern and legacy modes |
| B3 | Closed for feasibility | Installed qwen3:4b produced a valid tool call and constrained JSON. Keep output budget and endpoint selection under test |
| B4 | RTX 3050 listed as Unknown | Owner checks Windows Device Manager and NVIDIA driver/power state. Qwen3 ran with zero reported VRAM usage. Optional performance check only. Do not assume measured 4 GB or CUDA acceleration |
| B5 | Live Groq probes completed | Free confirmed by owner, live limits partially verified. Preview retirement, GPT proposal failures and 3.11 s Qwen outlier require pre-demo checks. No billing ledger access |
| B6 | DEFERRED to H — Neon Free unverified | Owner verifies [Neon console](https://console.neon.tech/) plan, available CU-hours, region, storage and connection limits. Before creating any resource, separately approve one isolated Free project named twiggy-phase1-probe, its temporary database phase1_probe and restricted role in an eligible region near the function. No unrelated DB access. Store pooled and direct URLs locally only after authorization |
| B7 | DEFERRED to H — Vercel Hobby unverified | Owner verifies [dashboard](https://vercel.com/dashboard), personal/non-commercial eligibility under [terms](https://vercel.com/legal/terms), usage, region and protection. Local developer CLI was exercised without project linking. Then separately approve one disposable Hobby project twiggy-phase1-probe and its HTTPS deployment with synthetic endpoints. No custom domain, paid integration or repository link required |
| B8 | Device/runtime and public transport uncertainty | Engineer records account-specific cold and warm evidence, origin and bearer preservation, SDK and Inspector versions, nested calls, durable restart and quota consumption. A blocked test is not evidence against Vercel |
| B9 | No public repository | Owner must supply unlock evidence and explicit authorization before any public repository. No Git initialization in this phase |
| B10 | Later stale worker race | Phase 8 must carry trusted turn/fence identity through MCP. Commerce must lock and compare the durable fence inside every mutation transaction including policy commits, cart writes and placement. Deny old fences after takeover even when RPC was sent earlier. Test delayed A after B takes ownership |

## Local emulation caveats

The unlinked developer CLI worked with explicit versioned builders and the local build-utils alias after Windows denied symlinks. Do not assume the default Vercel cache, hosted routing or request timeouts behave the same. If the ignored cache is later regenerated, verify the pinned builder versions and recreate only the missing alias in that disposable cache. Never run npm run build concurrently with the local emulator. Confirm every referenced asset is served as JavaScript, not fallback HTML. An interrupted 35s control reproduced the 30s warning. Shorter controls did not. Exact historical trigger remains undetermined. Verify disconnect propagation, bounded stream close, nested abort and function teardown under hosted conditions. CPU-only local inference remains slow.

## Evaluator questions

Confirm required MCP protocol/client versions, pre-issued bearer behavior, parameter expectations, EXTRA challenge semantics, live IST schedule versus flag-only opening, cold-start allowance, handling of infeasible #5/#6/#15/#20/#29/#34 and seed redistribution rights. Do not change fixtures to satisfy guesses.

## Secret handling

Use an ignored .env.local inside probes/phase-1 or process-local environment. Never paste secrets into chat, shell transcripts, VITE_* variables, Git or reports. For Groq use GROQ_API_KEY and only after checking the account set GROQ_FREE_CONFIRMED=yes. Future authorized database tests should use dedicated PHASE1_NEON_POOLED_URL and PHASE1_NEON_DIRECT_URL with TLS. Do not point the disposable local PostgreSQL script at Neon. Use Vercel interactive authentication when authorized, with a fresh probe-only PROBE_SECRET and exact PROBE_ORIGIN. No cloud provisioning until the exact plan, scope and region are verified and permission granted.

## Mandatory hosted checkpoint H

Phase 1 status is **ACCEPTED FOR LOCAL IMPLEMENTATION — HOSTED VERIFICATION PENDING** by explicit owner decision. This overrides the earlier rule that missing hosted evidence blocks local development. It grants Phase 1B only. Each later phase still requires independent review and explicit authorization.

Open H after the Phase 7 core MCP server is locally verified. Local Phases 8 and 9 may proceed on their own approved gates. Close H before final hosted evaluations in Phase 10 or any release. Obtain separate approval before provisioning or deploying. No billing, paid fallback or public repository without unlock evidence and authorization.

- Verify Neon Free plan, region and limits, scoped TLS access, pooling, transactions, restart and persisted recovery.
- Verify personal/non-commercial Vercel Hobby eligibility and allowances. Test a separately authorized deployment for SPA/API precedence, evaluator token and public /mcp.
- From an external network test both clients, authentication and revocation, isolation, all eight tools, streaming, nested calls, cancellation, timeouts, connection recovery and cold/warm behavior.
- Require a reviewed evidence report with deployment identity, quotas, redacted transcripts and failure/recovery results. Until then DB06–07 and V03–05 are DEFERRED, never passed. Failed H blocks hosted evaluation and release.

## Next account actions in order

1. Groq access is working. No additional key or test calls needed now. Before larger runs confirm [dashboard limits](https://console.groq.com/settings/organization/limits) and usage. Do not share credentials.
2. Neon. Sign into the [console](https://console.neon.tech/). Record plan, remaining storage, CU-hours, egress, eligible regions and whether a disposable project already exists. Stop before creating resources. Confirm the exact region, project and restricted role scope and explicitly authorize creation or use of the isolated target in B6. Only then configure the two ignored URLs. Use direct SQL for disposable setup and pooled runtime connections for application tests. Repeat parameterization, commit, rollback, parallel locks, pool recovery and reconnect after idle. No production data.
3. Vercel. Check [dashboard](https://vercel.com/dashboard) personal scope, Hobby plan, permitted personal/non-commercial purpose, remaining invocations, active CPU, memory-hours, transfer and deployment protection. After checking the [terms](https://vercel.com/legal/terms), confirm eligibility and region. Use the locally installed CLI's interactive login if needed. Do not supply a Vercel token in chat. Stop before linking or deploying. Explicitly authorize the single disposable target in B7, public evaluator URLs, isolated environment names and cleanup. Do not expose other projects or credentials.
4. After separate approval, run public HTTPS tests from outside Vercel with no login cookies. Compare default project routing to the local explicit-builder configuration. Repeat full tool, identity and stream tests, then check cold/warm timings, first chunk, request timeout, Neon-backed recovery and quota deltas. Remove authorized temporary resources after recording evidence.

Groq synthetic inference completed. Owner deferred Neon and Vercel until deployment. No infrastructure, Vercel login or deployment was authorized or performed. If a free entitlement is missing, keep the affected gate open.
