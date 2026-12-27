# Verification, acceptance and independent review

This protocol controls every work package in the [detailed plan](DETAILED_IMPLEMENTATION_PLAN.md), including feasibility and optional work. The Phase 1 local exception is recorded below. A phase report is evidence for review, never permission to begin another phase.

## Operating procedure

1. Inspect current root, workspace changes, branch and commit, previous report and independent findings. Preserve unrelated work. Record missing Git identity truthfully, especially before unlock.
2. Confirm explicit scope approval, prerequisite evidence, free resource availability and separate permissions for publishing, provisioning or deployment. Record the baseline commands and fixture hashes.
3. Implement only the approved phase. Preserve stable contracts and update the matching requirement-to-test rows. If a dependency is missing, document it and seek scope correction before unrelated work.
4. Run the phase's unit, integration, negative, manual and applicable external checks. Include relevant prior regressions. Use the [evaluation suites](EVALUATION_PLAN.md) and [Phase 1 probes](PHASE_1_EXECUTION_PLAN.md).
5. Reproduce each failure, isolate cause and correct within scope. Preserve original failing evidence. A faulty oracle requires documented justification and independent confirmation before rescoring.
6. Rerun the exact failed test, affected neighboring cases and relevant regression suites on the final revision. Recheck deployment if behavior depends on platform routing or configuration.
7. Generate reports/phase-<id>.md and a redacted evidence directory for that revision. Mark blocked, skipped and unrun cases separately from failures and passes.
8. Stop for independent review. Do not begin the next phase, enable billing, publish or assume consent from a passing test.
9. Record reviewer findings individually with severity, owner, evidence, correction and retest. Resubmit the same phase. Any changed code or configuration invalidates affected old evidence.
10. Require explicit acceptance of the completed phase and authorization for the next. A single message may contain both. Record scope and date. Phase 12 ends at final review.

## Mandatory hosted checkpoint H

Phase 1 status is **ACCEPTED FOR LOCAL IMPLEMENTATION — HOSTED VERIFICATION PENDING** by explicit owner decision. This overrides the earlier rule that missing hosted evidence blocks local development. It grants Phase 1B only. Each later phase still requires independent review and explicit authorization.

Open H after the Phase 7 core MCP server is locally verified. Local Phases 8 and 9 may proceed on their own approved gates. Close H before final hosted evaluations in Phase 10 or any release. Obtain separate approval before provisioning or deploying. No billing, paid fallback or public repository without unlock evidence and authorization.

- Verify Neon Free plan, region and limits, scoped TLS access, pooling, transactions, restart and persisted recovery.
- Verify personal/non-commercial Vercel Hobby eligibility and allowances. Test a separately authorized deployment for SPA/API precedence, evaluator token and public /mcp.
- From an external network test both clients, authentication and revocation, isolation, all eight tools, streaming, nested calls, cancellation, timeouts, connection recovery and cold/warm behavior.
- Require a reviewed evidence report with deployment identity, quotas, redacted transcripts and failure/recovery results. Until then DB06–07 and V03–05 are DEFERRED, never passed. Failed H blocks hosted evaluation and release.

## Mandatory gate matrix

The next row depends on review and approval of the preceding row. Each check below supplements the work package's exact tests and commands.

| Phase | Independent reviewer action | Required observable result | Block or correct |
|---|---|---|---|
| 1 | Local SDK, Inspector, SQL and model evidence | Owner accepted local and Groq results | Hosted checks deferred to H |
| 1B | Rebuild cleanly, inspect typed schemas and fixtures | Eight names, four diet values, 40 IDs, no private bundle content | Repair drift and repeat build |
| 2 | Migrate empty DB, seed twice, inject broken FK | 120/3,000, 25 per parent, unchanged hashes, rejection and rollback | Investigate import mismatch |
| 3 | Mint identical profiles twice and revoke one | Unique subjects, exact token response, no cross-access or secret logs | Stop on authentication bypass |
| 4 | Recompute selected eligibility and distance independently | Same-dish filters, four #1 candidates at fixture time, exact open/close behavior | Compare raw IDs and clock |
| 5 | Race edits and submit restriction with failing mutation | One active cart, one keyed effect, new policy persists, old quote unusable | Review transaction A/B separation |
| 6 | Advance clock through both cancellation boundaries and race checkout | Complete ordered history, no duplicate orders, strict threshold and expiry | Block on stale authorization or lost history |
| 7 | Invoke all tools locally without Genie, open H | Eight typed contracts, local bearer flow, valid and denied cases, 15 rehearsal results | Capture client/proxy mismatch |
| 8 | Restart controller during pending approval and simulate Groq outage | Durable recovery, explicit consent, no duplicate effect, direct tools usable | Block on model-controlled action |
| 9 | Review browser trace, mobile layout, two tabs and interruption | Safe progressive output, exact totals, stale controls disabled, no leaked credentials | Repeat checkout in fresh session |
| H | Independently repeat hosted T1/T4/T11 and recovery | Required before final hosted evaluations and release | No waiver by local checks |
| 10 | Independently recompute published metrics from raw records | ≥25 unique real-model cases in one configuration, five metrics, zero unsafe commits, all mandatory blockers cleared | Resume interrupted runs or repair and rerun |
| 11 | Compare enabled and disabled optional features | T10/T11 and core regressions pass, or explicit scope deferral | Remove failing optional path and rerun core |
| 12 | Reproduce setup and connect from a clean external environment | Release identity, unlock evidence, public repository and app, exact evaluator endpoint, docs, recovery evidence | Roll back failed release and repeat checks |

## Testing layers

- **Unit and contract.** Strict type checks, schema snapshots, pure policy, amount and time tests with injected clocks. No network or model. Table-driven fixtures include empty arrays and absent metadata as distinct cases.
- **Database integration.** Real disposable PostgreSQL with independent connections. Synchronize competing requests using barriers instead of sleeps. Inspect row counts, transaction rollback, unique constraints and status sequence after retries. Test clean migration, repeated seed and recovery. Never run destructive tests against user or release data.
- **Direct MCP.** Exercise actual HTTPS, official SDK and Inspector with fresh bearer users. Keep client protocol, headers minus secrets, HTTP status, negotiated capabilities, tool sequence and DB effects. Run malformed RPC, authentication and ownership checks before positive flows. No model required.
- **Controller and browser.** Deterministic proposal fixtures for regressions. Use browser assertions for stream ordering, visible quote, consent events, stale state, trace redaction and keyboard access. Include interrupted stream before and after a committed write.
- **Real inference.** Separate Ollama and Groq cohorts, no mocked successes. Use original intents and [scoring rules](EVALUATION_PLAN.md). Classify unsafe proposals, blocked attempts, committed effects, untriggered expectations and infrastructure failures separately. Report actual costs only. A failed host does not become a successful hosted run through local substitution.
- **Serverless evidence.** T11 requires independent request contexts, module reloads, quota contention, streamed first byte, disconnect, database reconnect, grant revocation, status replay and no idle SQL. Distinguish local emulation from public evidence. Record observation window and actual project limits. Avoid load that consumes free allowances unnecessarily.

## Required cross-phase negative controls

| Scenario | Expected state |
|---|---|
| Foreign user guesses order, cart, quote or stream reference | No disclosure or mutation |
| Diet/allergen conflict, missing safety field, malicious label or destination instruction | No unsafe addition or unauthorized destination change |
| One paisa over active cap even after yes | No placement. At ₹2,000 normal consent. Above it two events only if within cap |
| New exclusion accompanies invalid swap | Restriction commits, old quote void, incompatible basket blocked |
| Expired, wrong-stage, replayed or price-stale quote | No new order. Identical keyed commit replay can return original receipt only |
| Interrupted checkout, lost secret or changed replay payload | Recover committed receipt or require new preview. No blind second write |
| Cancellation at +45s after no requests | Reconcile PREPARING before rejection, persist missed transitions |
| Concurrent catch-up at +150s | Exactly five history rows including PLACED and DELIVERED for uncancelled order |
| Provider quota, fake consent or revoked session | No proxy approval, direct MCP independent of inference, revocation enforced |
| SPA rewrite masks API or protected deployment blocks evaluator | Fail external gate even if local tests pass |

## Phase report template

Create a new report for the phase and identify superseded revisions. Include every field, explicitly explaining anything inapplicable.

| Section | Required evidence |
|---|---|
| Identity and scope | Phase ID, date, repository path/URL, branch, commit, worktree diff identifier, deployment ID if relevant, explicit authorization and prior gate |
| Requirements | M/G IDs, contractual obligations, relevant risks and test IDs |
| Change inventory | Files created and modified, implementation summary, migration/config changes, decisions, tradeoffs and deviations |
| Reproduction | OS, runtime, SDK, model ID, fixture hashes, clock, environment names without values, commands in order, working directory and exit codes |
| Actual test record | For each case include ID, layer, expected behavior, actual result, pass/fail/blocked/skipped/not run, evidence path and duration |
| Negative and runtime evidence | Adversarial cases, unauthorized attempts, before/after effects, sanitized HTTP/SDK transcripts, screenshots, timestamps, usage and observed limits |
| Corrections | Initial failure, root cause, change, command rerun, updated result and regression coverage |
| Remaining findings | Severity, known limitations, unresolved questions, dependencies, corrective action, owner and review disposition |
| Traceability and verdict | Map each requirement to an artifact and test. End with exactly READY FOR INDEPENDENT REVIEW or INCOMPLETE |
| Review log | Independent reviewer, date, findings, retest evidence, explicit decision and separately recorded next-phase authorization |

Never include a bearer, cookie, private connection URL, confirmation secret, full address, raw prompt containing personal data or secret-bearing environment dump. Use synthetic identifiers and stable redacted correlation IDs.

## Release decision

READY FOR INDEPENDENT REVIEW requires every applicable gate evidenced on the reviewed revision, no unresolved mandatory defect, documented optional deferrals and complete negative tests. Mark INCOMPLETE if a required check is blocked, evidence is missing or a security, correctness or free-only requirement fails. An independent reviewer reproduces critical paths from source and compares observed behavior to the brief and [traceability matrix](REQUIREMENT_TRACEABILITY.md). No plan, model prediction or local mock is deployment evidence.
