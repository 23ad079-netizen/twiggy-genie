-- Execute only in the dedicated staging database as its owner.
-- A new, non-administrative SQL-created role must exist first.
BEGIN;
REVOKE CREATE, TEMPORARY ON DATABASE twiggy_genie FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE twiggy_genie TO twiggy_runtime;
GRANT USAGE ON SCHEMA public TO twiggy_runtime;
GRANT SELECT ON twiggy_migrations, seed_runs, restaurants, dishes, users, profiles,
 grants, carts, cart_items, confirmations, orders, order_items, order_status_history,
 requests, approval_events, rate_events TO twiggy_runtime;
GRANT SELECT (confirmation_id,user_id) ON quote_envelopes TO twiggy_runtime;
GRANT INSERT ON users, profiles, grants, carts, cart_items, confirmations, orders,
 order_items, order_status_history, requests, approval_events, rate_events TO twiggy_runtime;
GRANT UPDATE (diet,allergens,budget,city,lat,lng,location_source,address,memory_enabled) ON profiles TO twiggy_runtime;
GRANT UPDATE (revoked_at) ON grants TO twiggy_runtime;
GRANT UPDATE (state,version,restaurant_id,constraints,policy_blocked,policy_revision) ON carts TO twiggy_runtime;
GRANT UPDATE (quantity,observed_price) ON cart_items TO twiggy_runtime;
GRANT UPDATE (state,used_at) ON confirmations TO twiggy_runtime;
GRANT UPDATE (status,next_due_at) ON orders TO twiggy_runtime;
GRANT UPDATE (outcome,result_version) ON requests TO twiggy_runtime;
-- PostgreSQL locking reads require UPDATE on at least one column.
GRANT UPDATE (updated_at) ON restaurants, dishes, users, rate_events TO twiggy_runtime;
GRANT DELETE ON cart_items, rate_events, quote_envelopes TO twiggy_runtime;
COMMIT;
