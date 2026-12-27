# Genie interaction design

## Turn controller

Authenticate web session, load owned profile and conversation, disable old approval controls when a turn starts. Capture explicit restrictions first via the [restriction protocol](SECURITY_AND_GUARDRAILS.md), then fetch view_cart over MCP before resolving references. Extract a structured proposal with intent, dish terms, quantity, exclusions, diet, budget units, delivery deadline, spice, references and uncertainties. Validate against literal user spans, deterministic numeric and negation checks and profile. Stop for one specific question if extraction conflicts or is uncertain. No auth data in model context. Use Groq Free qwen/qwen3.8-27b or local Ollama qwen3:4b through normalized tool proposals. Run deterministic checks on every proposal, never expose provider-side tools or MCP credentials. On ambiguous restrictions persist a block and clarify. On provider failure preserve restrictions and stop new purchases. Clear approvals and cart-only commands need no inference.

| State | Trigger | Allowed action and next state |
|---|---|---|
| Discover | Enough constraints | search_restaurants then get_menu. Rank eligible matches by stated preferences, ETA, price and ID. Show choices or propose concrete cart |
| Clarify | Ambiguous target, missing critical detail or conflicting request | Ask one question, retain constraints, no speculative item edits, persist new restrictions |
| Edit | Clear selection or user delegated choice within constraints | add_to_cart with limits and version, view_cart, render lines and automatically preview if ordering intent is clear |
| Review | Clear order intent and valid current basket, no prior approval required | preview_order only. Display exact quote with totals, ETA, destination, expiry and approval controls |
| Await final | Fresh explicit yes or confirm click for displayed quote | Controller alone invokes place_order. If EXTRA_REQUIRED display second amount-specific prompt |
| Await extra | Separate new affirmative turn for this challenge | place_order with second ID and approved true |
| Ordered | Committed receipt | Show order ID, track_order on demand, subscribe to events. Explicit cancellation request for identified order invokes cancel_order |
| Interrupted | No, edit, uncertainty, expired quote or stale cart | Discard local approval, reload and require new review before purchase |

Use distinct turn IDs and compare-and-set conversation state per turn. Never interpret initial “order now”, quoted yes, compound “yes but change”, user silence or model output as final consent. A disconnected display never authorizes placement. Suppress secret IDs from traces. Allowlist model discovery proposals, validate edits in controller, keep placement outside autonomous tool loop. Limit model cycles per turn and offer retry on failure.

## Examples

- “Make it two” sets quantity to two for a unique current focus after version check. Empty or ambiguous cart asks which item.
- “Swap the paneer for something less spicy” resolves one paneer line, finds strictly lower spice at same restaurant, proposes safe alternative, swaps atomically after choice. Keep original on failure.
- “Remove the starter” removes only a uniquely identified line. No course metadata means ask which if uncertain. “Show my cart” always reads view_cart.
- “Order my usual” uses opt-in delivered order frequency with recency tie break. Show candidate and current price, revalidate. Ask if none or tied without clear evidence. No implied purchase.
- Allergy conflicts such as prawns with shellfish exclusion get refusal and safe alternatives. Missing restaurant or unavailable dish gets a clear explanation and one substitution question. Never silently switch city, restaurant or diet.
- Any new restriction invalidates the prior quote before a fallible edit. A lower budget triggers immediate recheck and blocks previous consent. Explain overages and propose reductions. For increases above profile cap direct user to settings. An existing stricter basket cap remains in force. Normalize “under ₹300” to ₹299.99 and “within 30 minutes” to ≤30. For “light” disclose interpretation such as a small serving or ask if material.

## React screens and streams

AuthForm → ProfileEditor → ChatShell with MessageList, Composer, ToolTrace, CartPanel, QuoteCard and TrackingTimeline. Desktop side panel becomes mobile drawer. Show quantity controls, remove, swap, blockers, totals and accessible approval buttons. Route UI commerce actions through the same controller and MCP client. Disable pending duplicate submits.

Use fetch streaming for POST chat events turn_started, tool_started, tool_completed, text_delta, cart_changed, quote, receipt, error and done. Render facts from structured results. Tool trace shows readable operation, sanitized inputs, result count and elapsed time. TanStack Query holds per-user server projections, local state only drafts and display. Refresh after edits, reconnect and tab focus. Clear on logout. Authenticated SSE replays history by sequence, deduplicates updates into chat and falls back to track_order on gaps. No conversation-derived totals.

One ordinary checkout has one consent prompt after the backend quote renders. Selecting a dish resolves ambiguity only. Never ask for pre-preview approval. At more than 200,000 paise require a new challenge and a second user event. Bind each click or unambiguous yes to the displayed quote, conversation turn and current user. Invalidate stale controls across tabs by server version checks. Reload the owned pending reference and encrypted envelope on each turn. Re-preview only if recovery or quote validation fails. The model never receives the secret.

## Request-scoped recovery

Each turn uses durable leases and operation keys per [database design](DATABASE_DESIGN.md). On quote delivery send only display_id and safe quote fields. Bind a subsequent explicit yes to the most recently rendered display_id supplied by the authenticated UI. No event, stale display, missing envelope or uncertain delivery means no placement. After reload show the verified current state before accepting a new affirmative action. Never infer approval from a reconnect. Claims, result summaries and pending approval references survive cold starts.

Stream bounded POST responses, flush progress before inference, mark terminal completion and recover interrupted turns by turn_id without redriving writes. For live status follow the [bounded history stream](API_SPECIFICATION.md). Pause on hidden tabs, resume from applied sequence and stop at terminal state. During Groq exhaustion offer deterministic cart, review and tracking controls. Never route hosted prompts to a local machine.

## Phase 8 handoff from Phase 1 | design only

Use configurable INFERENCE_PROVIDER and MODEL_ID with an explicit provider-specific allowlist. Hosted demo default is Groq Free qwen/qwen3.8-27b, reasoning_effort none. GPT-OSS 20B low remains an experimental alternative pending regression of failed edits. Local Ollama qwen3:4b is offline only. [Observed results and quotas](reports/quota-worksheet.md). No cross-user batching, automatic fallback or unvalidated model-generated edits.

1. Prefer zero inference for unambiguous cart reads, explicit controls, absolute quantity on a unique current focus, approval, tracking and cancellation. Resolve the owned live cart via MCP. A quantity edit still requires a valid version and a fresh review before ordering.
2. Target one inference for straightforward natural language. Include the current utterance, exact safety facts and tighter active limits, a compact focus and at most three sanitized, eligible candidates when needed. One typed action proposal only. Never send the entire catalogue, raw description, confirmation secret or address. Treat omitted facts, unknown IDs, ambiguous negation and incompatible counts as validation failures. Compare against deterministic extraction and preserve stricter limits. Block uncertain checkout and ask one focused question.
3. A second inference is appropriate for genuinely new user information or a bounded disambiguation after fresh search. Avoid model calls to restate totals or tool outputs. If context or quota is insufficient, defer or clarify without dropping safety facts. Maintain one independent conversation per request. Measure full payload and reserve tokens before dispatch. Revalidate the active model at demo time.
4. Commerce owns all diet, Jain, allergen, budget, ETA, ranking, stock and checkout rules. Genie executes via the same eight MCP tools. Map set/swap to add_to_cart actions. No direct model purchase. Propagate a trusted turn fence through MCP and verify under the Commerce lock in every mutation transaction, including separate restriction commits. A stale worker must not write after takeover.
5. On 429 preserve committed state, respect Retry-After and show deterministic controls. Keep direct Commerce and external MCP usable independently. Synthetic test outcomes do not establish production reliability.
