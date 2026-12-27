# Phase 8 local Genie implementation

**Local controller implemented and exercised. Independent review pending.**

PHASE 7B CORE HOSTED VERIFICATION PASSED — HOSTED CHECKPOINT H REMAINS OPEN

See [the H ledger](checkpoint-h.md) for transport investigation and the remaining T11 evidence. No deployment, hosted test, hosted role change, hosted order, package installation or Phase 9 implementation in this continuation.

## Integration

The server registers POST /api/chat under CHAT_ENABLED=true. It requires an authenticated WEB session, exact configured origin and CSRF token. Supply a UUID turn_id, message up to 1,000 characters and, on continuation, conversation_id. Optional revision checks stale clients. Only an unambiguous subsequent affirmative message paired with the pending display_id can consume a quote. The controller recovers its server-only confirmation secret from an authenticated encrypted envelope. Above ₹2,000 a new EXTRA display and another explicit approval are required.

A typical redacted NDJSON sequence starts with turn_started, then tool_started and tool_completed around view_cart, search_restaurants, get_menu, add_to_cart, view_cart and preview_order. cart_changed and quote precede done. A fresh affirmative turn reads the cart and calls place_order before receipt and done. A repeated identical turn returns recovery and done. Conflicting input under the same turn ID is rejected. On uncertain outcomes inspect the recovery reference and refresh state. Never automatically submit a new placement. Typed Commerce inputs and structured outputs use the existing contracts. The stream envelope itself is emitted by server code and still needs browser contract coverage.

The official 2.6.0 MCP client calls the configured same-origin /mcp with a server-issued child bearer. No cookie forwarding or redirects. Commerce policy, eligibility, monetary arithmetic, ranking, availability, validation and approval remain deterministic. PostgreSQL holds the conversation, focus, lease, receipt and quote. A 28 s lease fences stale turns, a 40 s child grant is revoked on finish and parent validity is rechecked. Working limits are 12 tool calls, 10 s per nested fetch, 18 s for provider fetch, 24 s chat cancellation and the existing 20 s MCP deadline. These timers cannot guarantee immediate cancellation of in-flight SQL or proxy work.

The controller handles bounded English commands for search, order, choice, quantity, removal, less-spicy substitution, cart review, tracking and cancellation. Parsed hard restrictions are applied before selection. Unresolved exclusions pause checkout. Unknown history prompts a clarification. The model can only propose search or clarification with checked literal terms and quantity. Clear deterministic turns skip inference. This intentionally narrow vocabulary has no general natural-language accuracy claim. Unsupported phrasing, preference/history integration and complete intent coverage need further evaluation.

## Local evidence

Windows, isolated Node 24.24.0, existing pinned dependencies and disposable loopback PostgreSQL. The server now declares the existing MCP client directly. No schema change. The following commands passed.

| Command under npm run | Result |
|---|---|
| typecheck, lint, build | TypeScript and source boundaries passed. Lint reported 11 warnings and 41 informational notices. Four workspaces built and two frontend files passed the bundle scan. |
| test:integrity -- --installed | 73 unchanged baseline hashes plus the updated traceability pin, workspace links and installed direct versions checked. |
| test:turns, test:providers | 4 classification and constraint cases plus 3 adapter tests with simulated provider responses, including 429, malformed proposals and configuration rejection. |
| test:transport | 9/9 disposals including intentional client interruption and deadline. See H ledger. |
| test:agent | Scripted proposals through real nested HTTP. Two app objects alternated on one listener. First order, recreation and approval took 456 ms. 92 nested requests in the first group and 86 in the recovery group, including protocol traffic. |
| test:checkout, test:mcp, test:lifecycle, test:auth | 29 checkout groups, modern and legacy SDK, eight tools, local 15-task suite, parity, lifecycle and 13 auth groups passed. The historical hosted rehearsal was not repeated. |
| test:agent:live | Separate real loopback Ollama qwen3:4b smoke. One Mysore Masala Dosa from R001, app recreation and affirmative approval took 13,353 ms overall. Zero purchases before approval and exactly one afterward. No Groq call. No measured token totals or scored accuracy from this smoke. |

The scripted path verified a ₹2,058 two-approval order, ambiguous choice, quantity change, less-spicy swap, removal, foreign conversation denial, lost and wrong displays, poisoned proposal rejection, expiry takeover and stale fence. A simulated model limit preserved the ₹299.99 cap and direct Commerce access. Two simultaneous 3,400-unit reservations admitted one against 6,400 units. The combined test initially hit the production chat limiter. Isolated scenarios now use separate disposable databases with the same limits. The recovery fixture destroyed the chat response at receipt emission after commit. Identical input recovered PLACED with one purchase. This exercises lost output after completion, not process death between database commit and turn finalization. Two same-process app objects do not establish separate hosted instances.

## Before any hosted integration

Keep chat disabled on the existing build. A future approved build needs a fresh upload inventory, restricted-role tests and least-privilege review for conversations, turns, inference_windows and quote_envelopes. Current production grants do not support this server path. Do not substitute an owner login. The previous 59-file inventory belongs to the deployed source snapshot only.

Configure PUBLIC_ORIGIN privately and require any INTERNAL_MCP_URL to equal that origin plus /mcp. Keep a shared server-only QUOTE_KEY (32 random bytes in canonical base64) and QUOTE_KEY_VERSION across instances. INFERENCE_PROVIDER=ollama with MODEL_ID=qwen3:4b is for local use only. Hosted use requires INFERENCE_PROVIDER=groq, verified Free eligibility, GROQ_FREE_CONFIRMED=true and private GROQ_API_KEY. Supported model IDs are qwen/qwen3.8-27b and openai/gpt-oss-20b. No automatic fallback. Refresh model availability and limits first. Reservations charge UTF-8 payload bytes plus 768 units, with provider-wide rolling caps of 8 requests and 6,400 units per minute and 80 requests and 160,000 units per day. These conservative local limits are not observed account allowances.

The live smoke is separate from deterministic regressions. Full adversarial and manual multi-turn acceptance, provider metering, interactive browser verification and the remaining hosted faults are outstanding. No final acceptance is asserted.
