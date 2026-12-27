# PostgreSQL design

Proposed migration specification. PK id UUID unless stated, required unless marked ?, timestamps timestamptz in UTC, money integer paise with nonnegative checks. Every mutable entity has updated_at and every table has created_at. Text enums use CHECK constraints. FK arrows point to parent id unless specified.

| Table | Fields and constraints beyond defaults |
|---|---|
| users | email text? unique normalized, password_hash text?, kind WEB/EVAL, state ACTIVE/DISABLED, expires_at timestamp? for eval. Require credentials for WEB |
| profiles | user_id UUID PK → users, address text?, city text, lat/lng numeric(9,6)? required unless UNSERVED, location_source PIN/CENTROID/UNSERVED, diet veg/jain/eggetarian/nonveg, allergens text[], budget int, revision bigint, memory_enabled bool default false |
| grants | user_id UUID → users, digest bytea unique, audience WEB/MCP, expires_at timestamp, revoked_at timestamp?, parent_id UUID?, unique(id,user_id), FK(parent_id,user_id) → grants(id,user_id) |
| restaurants | id text PK, name/city/cuisine/description_raw text, lat/lng numeric(9,6), rating numeric(2,1), opens/closes time, is_open bool, price_band smallint 1..4, fee int default 0, revision bigint |
| dishes | id text PK, restaurant_id text → restaurants, name text, veg_type veg/egg/nonveg, jain_friendly bool, spice_level smallint 0..5, allergens text[], price int, prep_minutes int positive, rating numeric(2,1), available bool, revision bigint, unique(id,restaurant_id) |
| carts | user_id UUID → users, restaurant_id text? → restaurants, state ACTIVE/CHECKED_OUT/ABANDONED, version bigint, policy_revision bigint, constraints jsonb validated even when empty of items, policy_blocked bool, unique(id,user_id), unique(id,restaurant_id) |
| cart_items | PK(cart_id UUID,dish_id text), restaurant_id text, composite FKs (cart_id,restaurant_id) → carts and (dish_id,restaurant_id) → dishes, quantity int 1..99, observed_price int |
| confirmations | user_id UUID, cart_id UUID, composite FK → carts(id,user_id), cart_version/profile_revision/policy_revision bigint, snapshot jsonb, digest bytea unique, stage FINAL/EXTRA, state LIVE/USED/VOID/EXPIRED, expires_at timestamp, used_at timestamp?, prior_id UUID? unique, FK(prior_id,user_id,cart_id) → confirmations(id,user_id,cart_id), unique(id,user_id,cart_id), unique(id,user_id) |
| orders | user_id UUID, cart_id UUID unique, confirmation_id UUID unique, composite FK (confirmation_id,user_id,cart_id) → confirmations, restaurant_id text → restaurants, FK (cart_id,restaurant_id) → carts, status lifecycle enum including CANCELLED, address_snapshot jsonb, subtotal/fee/total int, eta_minutes int, next_due_at timestamp?, unique(id,user_id), unique(id,restaurant_id), total=subtotal+fee |
| order_items | PK(order_id UUID,dish_id text), restaurant_id text, composite FKs to orders and dishes as for cart_items, name text, unit_price int, quantity int positive, line_total int = quantity × unit_price |
| order_status_history | order_id UUID → orders, seq int, status order enum, actor SYSTEM/USER, occurred_at timestamp, unique(order_id,seq), unique(order_id,status) |
| requests | user_id UUID → users, operation/key text, payload_digest bytea, outcome text, cart_id UUID?, order_id UUID?, before_version/merged_version/result_version bigint?, owner-composite FKs to carts and orders, unique(user_id,operation,key). No raw grant or quote secret |
| conversations | user_id UUID → users, state text, focus_dish text? → dishes, last_cart_version bigint?, pending_confirmation UUID?, FK(pending_confirmation,user_id) → confirmations(id,user_id), unique(id,user_id), turn bigint, redacted_context jsonb. Validate owner of pending quote. Persist only the pending reference here |
| approval_events | user_id UUID, confirmation_id UUID unique, FK(confirmation_id,user_id) → confirmations(id,user_id), source GENIE/HOST, turn_id UUID, unique(user_id,turn_id), approved_at timestamp. No claim of human proof for HOST |
| inference_windows | PK(provider text, model text, window_start timestamptz, interval_kind text), reserved_requests/reserved_tokens bigint, atomic quota reservations |
| turns | user_id UUID, conversation_id UUID, owner-composite FK → conversations, turn_id UUID, input_digest bytea, expected_revision bigint, state CLAIMED/DONE/FAILED, lease_until timestamptz, fence bigint, receipt_key text?, redacted_result jsonb?, unique(user_id,turn_id) |
| quote_envelopes | confirmation_id UUID PK, user_id UUID, conversation_id UUID, owner-composite FKs to confirmations and conversations, display_id UUID unique, ciphertext bytea, nonce bytea, key_version text, expires_at timestamptz, unique(key_version,nonce) |
| rate_events | bucket_digest bytea, operation text, reserved_at timestamptz, units int positive, expires_at timestamptz. Index (bucket_digest,operation,reserved_at) and expiry |
| seed_runs | source_digest text unique, counts jsonb, imported_at timestamp |

```mermaid
erDiagram
 users ||--|| profiles : has
 users ||--o{ grants : authenticates
 users ||--o{ conversations : owns
 confirmations ||--o| approval_events : records
 users ||--o{ requests : deduplicates
 users ||--o{ carts : owns
 restaurants ||--o{ dishes : offers
 restaurants o|--o{ carts : serves
 carts ||--o{ cart_items : contains
 dishes ||--o{ cart_items : identifies
 carts ||--o{ confirmations : binds
 confirmations ||--o| orders : authorizes
 carts ||--o| orders : becomes
 users ||--o{ orders : owns
 orders ||--|{ order_items : snapshots
 dishes ||--o{ order_items : references
 orders ||--|{ order_status_history : records
```

## Invariants and import

- Partial unique active cart per user and LIVE confirmation per cart. Index restaurants(city,cuisine,rating), dishes(restaurant_id,price), orders(user_id,created_at), due nonterminal orders(next_due_at), confirmations(expires_at), grants(user_id), conversations(user_id). History sequence supports replay. No cascading deletion of orders or catalogue references. Derive preferences from delivered snapshots.
- Enforce ranges on coordinates and ratings, canonical distinct allergen arrays, Jain implies veg. Lock profile then cart then restaurant and sorted dishes then confirmation in every checkout path. Serialize active-cart creation on profile. Use database time after locking. Revisions change on every relevant update, including price restoration.
- Read original JSON as canonical UTF-8, compare CSV with explicit booleans and semicolon arrays, verify ID sequences, fields, counts and joins against [audit](PROJECT_ANALYSIS.md). Stage and validate before one transaction, insert parents first, split hours, multiply rupees by 100 exactly, mark available as simulated. Duplicate seed digest skips work. Reject unexpected differences for review. Controlled updates bump revisions and void affected quotes. Never overwrite orders or delete absent records on seed. Keep intents outside runtime retrieval.

Use timestamptz for every timestamp above. Keep the same active cart identity across edits, removals and restaurant switches. Delete old lines before changing restaurant in the same transaction. A policy-only cart can have null restaurant. Never reset restrictions by clearing items. A specifically confirmed end of shopping session in web settings abandons that cart and voids quotes under lock. No MCP edit resets constraints. Persist per-user turn deduplication and approval evidence in the same placement transaction. Derive GENIE versus HOST from credential provenance, using a server-issued internal grant with a WEB parent for Genie, never from model arguments. Keep confirmation digest as verifier. Only Genie may store a short-lived encrypted delivery envelope as defined below. Follow [transaction and recovery rules](SECURITY_AND_GUARDRAILS.md).

## Invocation safety

Use row locks on inference_windows per provider/model and shared account plus rate bucket locks in stable order. Count unexpired rate_events over sliding windows and reserve quota atomically using database time. Include all retries and in-flight reservations, deny on storage failure and prune expired entries in bounded request batches. A new model cannot evade account limits. Auth abuse buckets are separate from inference. No periodic queries.

Claim a turn once with a bounded lease and monotonically increasing fence under conversation lock. Compare expected revision and fence before saving or issuing a new mutation. A takeover first checks existing deterministic operation receipts. Never repeat a committed edit. Enforce unique owner/turn and tie placement approval to that turn. The chat request and remote tool are separate transactions. Recover downstream effects by keyed receipt, never by assuming a distributed commit. Persist the Genie envelope before enabling approval. Lost envelope or failed delivery requires new preview. Status history and deadlines follow [API rules](API_SPECIFICATION.md).

