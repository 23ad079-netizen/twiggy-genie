# Remote MCP contract

Use official SDK Streamable HTTP at HTTPS /mcp. Authenticate every request with Authorization bearer, resolve user before dispatch, reject missing/expired credentials with HTTP 401 and challenge. Use the official v2 SDK for [current Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) with request-scoped metadata and SDK-managed mirrored headers. Test [earlier Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) separately, including initialize, initialized, negotiated headers and 202 notifications. Do not require a legacy handshake from a current client. Support JSON or request-scoped SSE, reject unsupported standalone GET with 405. Exercise tools/list and tools/call across both versions. Validate Origin when present. Pre-issued tokens are the brief's interoperability target. Do not assume support for [OAuth discovery](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization) without implementing and testing it.

## Shared schema dictionary

Closed objects, ? optional, [] array, | alternatives, enum labels literal. Strings by default. R and D match R plus three digits and D plus four. UUID for order and cart, opaque nonempty secret for confirmation, ISO UTC timestamps, integer minutes and quantities, INR amounts ≥0, ratings numeric 0..5. Boolean fields explicitly marked bool. All tool successes return structuredContent plus equivalent JSON text. Generate typed outputSchema for success and validate before sending.

- Limits = {diet?:profile diet, allergens?:string[], max_total?:money, max_eta_minutes?:positive integer, min_spice?:integer 0..5}. May tighten only. Apply to every line for safety, total ETA to whole cart.
- Search = {quantity?:int 1..99,basket_mode?:new|append,query?,cuisine?,veg?:bool,min_rating?:rating,max_price?:money,limits?:Limits}. False removes optional veg filter only. Query matches restaurant or dish names as literal normalized text.
- Restaurant = {summary,restaurant_id:R,name,city,cuisine,rating,open_hours,is_open:bool,fee:money}. is_open is effective now.
- Dish = {summary,dish_id:D,name,veg_type:veg|egg|nonveg,jain_friendly:bool,spice_level:int 0..5,allergens:string[],price:money,prep_minutes:int,rating,available:bool,eta_minutes:int,eligible:bool,reasons:string[]}.
- Results = {restaurants:[{restaurant:Restaurant,best_match:Dish,projected_total:money,projected_eta_minutes:int}]}. MenuQuery = {restaurant_id:R,quantity?:int 1..99,basket_mode?:new|append,limits?:Limits}. Menu = {restaurant:Restaurant,dishes:Dish[]}.
- Edit = {dish_id?:D,quantity?:int 1..99,action?:add|set|remove|swap|replace_cart|restrict,replace_dish_id?:D,cart_version?:int,block?:bool,resolve_block?:bool,limits?:Limits,request_id?:UUID}. Default add one. Set requires quantity, remove omits quantity, swap requires old replace_dish_id and inherits quantity unless supplied. replace_cart explicitly starts over with one line. Require version for set, remove, swap and replace_cart. Require dish_id except for restrict, which accepts limits or block=true without item fields. resolve_block=true requires explicit clarified limits. Reject irrelevant fields.
- Cart = {applied_version?:int,policy_revision:int,policy_blocked:bool,cart_id:UUID|null,version:int,restaurant_id:R|null,items:[{dish:Dish,quantity:int,line_total:money}],subtotal:money,fee:money,total:money,eta_minutes:int|null,limits:Limits,blockers:string[]}. Empty read gives null IDs, zero version and totals if no active cart.
- Preview = {cart_version?:int}. Quote = {cart:Cart,confirmation_id,expires_at,stage:FINAL|EXTRA,requires_extra:bool,delivery_summary}. Show destination summary without exposing full private address to model.
- Place = {confirmation_id,approved?:bool,request_id?:UUID}. Submitting ID attests approval in external client, reject explicit false. EXTRA requires explicit true and fresh EXTRA ID.
- OrderRef = {order_id:UUID}. Tracking = {order_id:UUID,status:lifecycle enum,total:money,eta_minutes:int,history:[{status,at:timestamp}],can_cancel:bool}. Placement = {result:PLACED,order:Tracking} | {result:EXTRA_REQUIRED,quote:Quote}.

## Exactly eight registrations

| Tool | Input → output | Write | Enforced behavior and representative codes |
|---|---|---|---|
| search_restaurants | Search → Results | no | Find open local matches using [search rules](API_SPECIFICATION.md). Empty list valid, INVALID_FILTER for bad range |
| get_menu | MenuQuery → Menu | no | Read by ID including closed or nonlocal for inspection. Mark blockers, UNKNOWN_RESTAURANT |
| add_to_cart | Edit → Cart | yes | Persist restrictions first, then atomic item edit at server prices. UNKNOWN_DISH, MIXED_RESTAURANT, STALE_CART, CLOSED, UNAVAILABLE, DIET, ALLERGEN, BUDGET, ETA |
| view_cart | {} → Cart | no | Reprice live, show stale/closed blockers, no silent substitution. AUTH_REQUIRED before read |
| preview_order | Preview → Quote | yes | Validate and snapshot, supersede previous. EMPTY_CART, STALE_CART or policy error |
| place_order | Place → Placement | yes | Consume current quote or return second challenge, INVALID_CONFIRMATION, EXPIRED, STALE_QUOTE or policy error |
| track_order | OrderRef → Tracking | no | Owned status and history, ORDER_NOT_FOUND |
| cancel_order | OrderRef → Tracking | yes | Lock and cancel before preparation, ORDER_NOT_FOUND or TOO_LATE |

Use SDK protocol errors for malformed RPC and unknown methods. Tool failures use isError true and safe JSON text matching HTTP error body. Never retry placement with generated IDs. See [checkout](SECURITY_AND_GUARDRAILS.md).

## External acceptance

Mint two users per [HTTP spec](API_SPECIFICATION.md). Configure Inspector Streamable HTTP URL and Authorization header. Negotiate per protocol revision, list eight schemas, inspect R001/D0001, find a currently eligible dish, edit and view, preview, approve, place, track, cancel. Repeat on a free bearer-capable client or official SDK harness, capture redacted transcript with versions. Repeat negative cases from [evaluation](EVALUATION_PLAN.md) without Genie. Test the hosted endpoint from outside deployment network.

## Discovery and matching

Publish field descriptions, ranges, enum values, defaults, examples, units and read/write annotations in tools/list. Use top-level object schemas with runtime conditional checks for edit variants and a discriminated placement result. Describe safe next actions and common error recovery. Example search input for two portions is {"quantity":2,"veg":true,"max_price":150,"limits":{"max_total":300,"max_eta_minutes":30,"min_spice":4}}. Document cuisine choices from the seed, include city from profile and explain that veg=false never overrides diet. No extra tools.

New mode (default) evaluates a hypothetical basket of quantity units under active restrictions, without clearing existing lines. Append mode projects existing quantities plus requested units, rejects mixed restaurants and evaluates total ETA and cost across all lines. Respect the 99 per-line maximum. Apply all filters to the same candidate. Return one best eligible dish per restaurant with projected total and ETA. Menu gives each dish's eligibility for the same mode and quantity, with reason codes. On a blocked policy return no eligible results. Summary strings come from validated cuisine, city, ratings, diet, quantities, prices and ETA only. Never echo raw descriptions. A read never persists new filters. To enforce new restrictions first call add_to_cart with action restrict. No client may submit a user ID, computed total or status.

For interoperability include matching text fallback on success, redact secrets from diagnostic logs and verify auth survives reverse proxy routing. Mark preview as a write because it supersedes a prior quote. Treat host assertions as attestations only.

## Vercel transport acceptance

Prefer stateless Streamable HTTP with one isolated SDK binding per request and no sticky session or local user registry. Reuse schema definitions only. Confirm compatibility with the actual SDK and evaluator protocol before relying on stateless mode. Route /mcp to Node before SPA fallback. Give one parser ownership of the body. Pipe supported streams, propagate aborts and dispose request-bound transports after completion. Never share response writers or initialized subjects across requests.

Exercise interleaved A/B calls, independent invocations, cold initialization, malformed negotiation, event-stream and JSON clients, no-session retries, and real Inspector through public HTTPS. If a required protocol needs sessions, record failure and evaluate owner-bound expiring metadata in Neon before choosing an alternative. No in-memory session fallback. Direct tools never call an LLM. See [probe checklist](PHASE_1_EXECUTION_PLAN.md).
