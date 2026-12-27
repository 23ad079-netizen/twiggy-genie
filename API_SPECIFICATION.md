# HTTP contract proposal

Only the eval route and /mcp path are mandated. Everything else here is a proposed interface. JSON objects use the named [shared types](MCP_TOOL_SPECIFICATION.md). Money on wire in INR up to two decimal places, convert exactly. GET inputs use query or path, POST/PATCH use JSON. Reject unknown mutation fields, malformed IDs, nonfinite numbers and caller-supplied ownership. Success 200 unless indicated.

## Required public route

POST /api/eval/token accepts exactly the profile shape below. Diet accepts veg, jain, eggetarian or nonveg. Allergens is an array of strings, including empty. City is a nonblank string and budget a nonnegative number. No login, address, password or extra handshake. Each valid call atomically creates a new EVAL user, profile and scoped grant even for identical input.

```json
{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}
```

```json
{"token":"..."}
```

Return only token. Use Authorization bearer on /mcp immediately. Preserve unfamiliar allergens as blocking constraints. Unsupported cities get no serviceable results, no invented pin (store non-routable location with nullable coordinates and location_source UNSERVED as defined in the database design). Missing required field or wrong type gives 400. Never auto-retry minting.

## Proposed web routes

| Method and path | Access and input | Response and checks |
|---|---|---|
| POST /api/signup | public {email,password,profile} | 201 {user_id,profile} + session. Unique valid email, long password, complete profile |
| POST /api/login | public {email,password} | {user_id} + rotated session or generic 401 |
| POST /api/logout | web {} | 204 revoke session and child grants |
| GET /api/profile | web | Profile |
| PATCH /api/profile | web partial Profile + revision | Profile, reject stale, increment revision and void quotes |
| POST /api/mcp-token | web {} | {token,expires_at}, show once |
| POST /api/chat | web {conversation_id?,message,turn_id,display_id?} | streamed typed events per [agent](AGENT_DESIGN.md), owner and turn checks |
| GET /api/orders/{order_id}/events | web, optional Last-Event-ID | SSE status history then updates, 404 for inaccessible order |

Profile includes eval fields plus address string, pin lat −90..90 and lng −180..180, optional memory_enabled boolean and read-only revision. Web signup requires supported city and delivery details. Use CSRF protection for cookie writes.

## Commerce adapters

Require authenticated web session with CSRF on writes or scoped internal commerce identity. No public anonymous access. Each row inherits exact tool arguments, outputs, errors and guardrails. Bind path fields once. Map Idempotency-Key to request_id for edits and placement, rejecting conflicting keys. For other writes use the recovery rules in [security](SECURITY_AND_GUARDRAILS.md).

| Method and path | Input → success | Specific rejection |
|---|---|---|
| GET /api/restaurants | Search → Results | 400 invalid filters |
| GET /api/restaurants/{restaurant_id}/menu | MenuQuery → Menu | 404 unknown |
| GET /api/cart | empty → Cart | 401 invalid session |
| POST /api/cart/items | Edit → Cart | 409 stale/mixed, 422 unsafe |
| POST /api/orders/preview | Preview → Quote | 409 empty or closed |
| POST /api/orders | Place → Placement | 409 invalid quote, 422 policy |
| GET /api/orders/{order_id} | OrderRef → Tracking | 404 outside owner |
| POST /api/orders/{order_id}/cancel | OrderRef → Tracking | 409 too late |

Errors use {error:{code,message,retryable,field?},request_id}. 400 schema, 401 credentials, 403 origin/scope, 404 resource, 409 state, 422 constraints, 429 rate, 503 temporary dependency. Never reveal another user's existence.

## Search and lifecycle semantics

Use profile city. A single eligible dish must satisfy all dish filters simultaneously. Restaurant rating is distinct from dish rating. Compute great-circle km by Haversine with radius 6371 from restaurant to pin or arithmetic mean of that city's 20 restaurant coordinates. Travel minutes = ceil(km × 60 / 20). ETA = travel + dish prep or maximum line prep for a parallel kitchen. Label centroid estimates. Sort by ETA then rating descending then ID. max_price applies per unit. Search evaluates requested quantity (default one) against max_total and profile on a proposed basket, with zero tax and fee. See [basket modes](MCP_TOOL_SPECIFICATION.md).

Use Asia/Kolkata local time. Require is_open and start inclusive, end exclusive. Overnight means time ≥ start OR time < end. Reject invalid schedules. Re-evaluate on add, preview and placement. Preserve blocked lines for removal. Existing orders continue.

Commerce inserts PLACED, database placement time, history and next_due_at atomically. Due offsets from placement are +15s ACCEPTED, +45s PREPARING, +90s OUT_FOR_DELIVERY, +150s DELIVERED. Demo seconds are independent of delivery ETA minutes.

On track, history, subscription, cancellation and preference reads reconcile relevant owned orders first. Lock each order, sample database time after lock, append every missing due edge in order at its scheduled timestamp, advance from the previous deadline and commit together. No startup sweep. track_order locks the owned row, catches up to the sampled database time and returns that transaction's committed snapshot and ordered history. Direct reads and cancellation wait for the target lock or report retryable timeout. Unique (order_id,seq) and (order_id,status) protect retries. A new invocation needs only the database.

For GET events, authenticate owner and reconcile immediately, replay seq > Last-Event-ID in order, then wait only within this request for the next due deadline or stream budget. Release SQL resources while waiting. Recheck grants and reconcile on wake. Close by 20s or earlier platform limit and immediately after terminal delivery. On reconnect use last applied seq, reload full history on gaps or invalid cursors. A cancellation in another invocation is visible on the next reconciliation or reconnect. Invalidate the cancelling client's view immediately. If streaming fails, request track_order at the next expected deadline or user refresh. No background timer, idle polling or promise of push while disconnected.

Cancellation shares the reconciliation transaction. At or beyond +45s reject even if stored state was PLACED. Commit due history even on business denial. Only PLACED and ACCEPTED may become CANCELLED. Terminal rows have null deadlines. Reject skips and reversals. Repeated cancellation returns existing CANCELLED history without another transition.

## Deployment contract

Static SPA and Express functions share a Vercel origin. Preserve HTTP methods, paths, Authorization, Origin, Last-Event-ID and MCP negotiation headers. Private responses use no-store. Reject oversized inputs early (proposed 64 KiB JSON). Use 429 for local limits and retry guidance for provider exhaustion. If headers already streamed, emit a typed terminal error and close. Rehydrate state from committed data on reconnect. A display_id is an opaque correlation value for an already rendered Genie quote, never a placement credential.
