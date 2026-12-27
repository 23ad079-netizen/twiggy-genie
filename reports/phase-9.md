# Phase 9 • Local verification and integrated candidate

PHASE 8 LOCALLY VERIFIED FOR CONTINUATION — HOSTED ACCEPTANCE AND FULL EVALUATION PENDING

PHASE 7B CORE HOSTED VERIFICATION PASSED — HOSTED CHECKPOINT H REMAINS OPEN

Local review result **READY FOR INTEGRATED HOSTED READINESS REVIEW**. See [evidence](phase-9-verification.txt), [desktop](phase-9-approve.png), [mobile](phase-9-mobile-review.png), [sign-in](phase-9-welcome.png) and [open gates](checkpoint-h.md).

## Changes and limits

The Phase 8 review found drift in the shared stream contract, especially flat quote fields, missing turn IDs and unsupported revision, choice and recovery events. Both endpoints now validate the same strict NDJSON events. Request revision and optional displayed cart_version prevent edits against stale state. Guarded regex and array access replaces all 11 non-null assertions. The server uses the existing WEB session, CSRF, session-bound conversation, turn fence and parent-linked grant. The SDK path still uses 10 s nested fetches, 18 s provider fetch, 20 s MCP deadline, 24 s chat cancellation, 28 s lease and 40 s grant. Cleanup revokes completed grants. Interrupted operations still require authoritative reconciliation. Prior parent revocation and provider tests are historical.

React and Vite serve signup, login, profile, city and editable coordinates, limits, incremental messages, tool activity, cart edits, choices, quotes, explicit approvals and live tracking. A browser never receives the sealed purchase capability through chat. GET /api/workspace restores current-session conversation ID and revision and the latest owned order. Refresh discards transcript and pending controls, retains server context and requires a fresh preview. A lost receipt prompts refresh and synchronization without resubmitting a purchase. No persistent browser credential or transcript store. A same-origin broadcast invalidates other views. Latest order only, no historical order browser. Server replies are split into text events after deterministic processing. Network buffering may combine frames.

Tests used real Chrome with same-origin frames, 1180 and 375 px widths, a shared cookie jar, sequential accounts, fixed test time and scripted model proposals. Actual React, HTTP, official SDK and PostgreSQL paths ran. Keyboard focus and Tab were sampled. Full manual accessibility, independent physical devices, separate browser profiles and hosted behavior remain open. JSX is built, linted and browser-tested without new React type packages. TypeScript checks cover TS files. No new live inference. Earlier Ollama evidence remains separate.

Initial issues included the quote mismatch, missing inference conflict-key SELECT privileges (42501), sandboxed Chrome exiting and browser time disagreeing with the fixed server clock. Corrected the shared contract and delta, ran isolated Chrome outside the sandbox and aligned only the test page clock. The second-frame refusal, ordinary duplicate click, high-value second confirmation, cancellation, SSE reconnection, synthetic HTML escaping and interrupted checkout passed. No production time or catalogue changes.

## Candidate

Use only .twiggy/twiggy-review-GQigfA. Discard the earlier qJLhEU path from consideration. [Inventory](phase-9-upload.sha256) contains 71 files, 335817 bytes. SHA-256 918ac0698f7399d0d41dbf97a4f6d67cfc3797cdc668049433060eac46bb5949. Rehashed all files after staging. Existing 59-file allowlist plus six agent modules, chat route, three web modules, CSS and SVG. No environment files, credentials detected by the reviewed scanner, reports, test harness, owner SQL, database dumps or catalogue uploads. No link or deployment. Historical manifests describe previous source versions. Use phase-9-files.sha256 for this review.

Existing six migrations suffice. Installed direct versions and lock links passed. No new clean install attempted. Preserve Node 24.x, sin1 only, Vite, apps/web/dist, 30 s maximum, migration assets and existing API, health and MCP rewrites. Keep the existing locked installation and npm run build. Confirm npm ci and actual streaming on the next separately authorized build. No new provider, package, hosting project or schema needed.

## Owner actions only after separate authorization

1. Check the dedicated staging project and production branch, Free/Hobby quotas and readiness §16. Confirm current Groq Free console access to qwen/qwen3.8-27b, tool support, RPM, RPD, TPM, TPD and remaining allowance. Local rolling guards are 8 requests and 6400 reserved units/minute, 80 requests and 160000 units/day. Stop if incompatible. No paid or automatic model fallback.
2. Review scripts/runtime-agent-grants.sql. The existing role needs conversation and turn reads, specific inserts and updates, quota upsert columns and encrypted quote reads, inserts and updated_at locking rights. The former ciphertext read denial intentionally changes. Ciphertext modification remains prohibited. Keep the key separate. Capture current effective privileges privately and approve this change explicitly. The local test applied only the delta under a disposable role. The production identity guard remains unexecuted.
3. After grant approval only, use Windows PowerShell 5.1 from the workspace root in a fresh terminal. Verify the bare direct endpoint against the production branch in Neon privately. psql prompts for the owner password without echo. Never paste a connection string. Stop on any mismatch or failure.

```powershell
$psql = Join-Path $env:ProgramFiles 'PostgreSQL\18\bin\psql.exe'
$ca = Join-Path $env:LOCALAPPDATA 'TwiggyGenie\certs\cacert.pem'
$endpoint = Read-Host 'Verified staging direct host only'
if ($endpoint -notmatch '^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$' -or $endpoint -match '-pooler\.' -or !(Test-Path -LiteralPath $ca)) { throw 'Stop' }
$opts = @('-X','-W','-v','ON_ERROR_STOP=1','-d',"host=$endpoint port=5432 dbname=twiggy_genie user=twiggy_genie_owner sslmode=verify-full gssencmode=disable sslrootcert='$($ca.Replace('\','/'))'")
& $psql @opts -f .\scripts\runtime-agent-grants.sql
if ($LASTEXITCODE) { throw 'Stop and inspect' }
& $psql @opts -c "BEGIN READ ONLY; SELECT table_name,privilege_type,is_grantable,count(*) FROM information_schema.column_privileges WHERE grantee='twiggy_runtime' AND table_schema='public' AND table_name IN ('conversations','turns','inference_windows','quote_envelopes') GROUP BY 1,2,3 ORDER BY 1,2; ROLLBACK;"
if ($LASTEXITCODE) { throw 'Stop' }
```

Compare scopes with the reviewed delta and baseline. No grantable rights. On unexpected results leave chat disabled, inspect and seek approval for a targeted privilege rollback. Never rerun bootstrap or switch runtime to owner.

4. After private configuration authorization only, open the existing Vercel project → Settings → Environment Variables → Production. Preserve TWIGGY_HOSTED, PUBLIC_ORIGIN, NEON_DIRECT_HOST (hostname only), NEON_POOL_URL (restricted pooled twiggy_runtime only), EVAL_ENABLED, SESSION_TTL and TOKEN_TTL. Add INTERNAL_MCP_URL=https://twiggy-genie-staging-five.vercel.app/mcp matching PUBLIC_ORIGIN exactly, INFERENCE_PROVIDER=groq, MODEL_ID=qwen/qwen3.8-27b, GROQ_FREE_CONFIRMED=true only after verification, GROQ_API_KEY as sensitive, QUOTE_KEY_VERSION=v1 and QUOTE_KEY as sensitive. Use CHAT_ENABLED=true only after grant review. Set TRANSPORT_DIAGNOSTICS=1 for the bounded verification window. Never use VITE_ for secrets.
5. Generate QUOTE_KEY locally in a private terminal with clipboard history and synchronization disabled. Paste directly into the sensitive production field, keep one stable version across instances and clear the clipboard immediately. No console output or file storage.

```powershell
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try {
  $rng.GetBytes($bytes)
  Set-Clipboard -Value ([Convert]::ToBase64String($bytes))
  Read-Host 'Paste into the private field now, then press Enter' | Out-Null
} finally {
  Set-Clipboard -Value ' '
  [Array]::Clear($bytes,0,32)
  $rng.Dispose()
}
```

6. Stop before linking or deploying. Require separate deployment and hosted test authorization. No H closure or Phase 10 evaluation in this work.
