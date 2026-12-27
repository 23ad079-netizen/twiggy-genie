CREATE UNIQUE INDEX single_cart ON carts(user_id) WHERE state='ACTIVE';
CREATE UNIQUE INDEX single_quote ON confirmations(cart_id) WHERE state='LIVE';
CREATE INDEX restaurant_lookup ON restaurants(city,cuisine,rating);
CREATE INDEX dish_lookup ON dishes(restaurant_id,price);
CREATE INDEX user_orders ON orders(user_id,created_at);
CREATE INDEX due_orders ON orders(next_due_at) WHERE status NOT IN ('DELIVERED','CANCELLED');
CREATE INDEX quote_expiry ON confirmations(expires_at);
CREATE INDEX user_grants ON grants(user_id);
CREATE INDEX user_chats ON conversations(user_id);
CREATE INDEX rate_bucket ON rate_events(bucket_digest,operation,reserved_at);
CREATE INDEX rate_expiry ON rate_events(expires_at);

CREATE FUNCTION guard_row() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' OR TG_TABLE_NAME IN ('order_items','order_status_history') THEN
   RAISE EXCEPTION 'immutable record' USING ERRCODE='23514';
 END IF;
 IF TG_TABLE_NAME='orders' AND
   (to_jsonb(NEW)-ARRAY['status','next_due_at','updated_at']) IS DISTINCT FROM
   (to_jsonb(OLD)-ARRAY['status','next_due_at','updated_at']) THEN
   RAISE EXCEPTION 'immutable order snapshot' USING ERRCODE='23514';
 END IF;
 IF TG_TABLE_NAME IN ('profiles','restaurants','dishes') THEN
   NEW.revision:=OLD.revision+1;
 END IF;
 IF TG_TABLE_NAME='carts' THEN
   IF NEW.user_id<>OLD.user_id OR NEW.version<OLD.version OR NEW.policy_revision<OLD.policy_revision THEN
     RAISE EXCEPTION 'invalid cart revision or owner' USING ERRCODE='23514';
   END IF;
 END IF;
 NEW.created_at:=OLD.created_at;
 NEW.updated_at:=clock_timestamp();
 RETURN NEW;
END $$;

DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['users','profiles','grants','restaurants','dishes','carts','cart_items','confirmations','orders','order_items','order_status_history','requests','conversations','approval_events','inference_windows','turns','quote_envelopes','rate_events','seed_runs'] LOOP
 EXECUTE format('CREATE TRIGGER row_guard BEFORE UPDATE %s ON %I FOR EACH ROW EXECUTE FUNCTION guard_row()',
 CASE WHEN t IN ('orders','order_items','order_status_history') THEN 'OR DELETE' ELSE '' END,t);
 END LOOP;
END $$;
