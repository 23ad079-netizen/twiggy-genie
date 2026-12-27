CREATE FUNCTION valid_limits(l jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE k text;
BEGIN
 IF jsonb_typeof(l)<>'object' OR l-ARRAY['diet','allergens','max_total','max_eta_minutes','min_spice'] <> '{}'::jsonb THEN RETURN false; END IF;
 IF l?'diet' AND coalesce(l->>'diet','') NOT IN ('veg','jain','eggetarian','nonveg') THEN RETURN false; END IF;
 IF l?'allergens' THEN
  IF jsonb_typeof(l->'allergens')<>'array' THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(l->'allergens') a WHERE jsonb_typeof(a)<>'string') THEN RETURN false; END IF;
  IF NOT canonical_tags(ARRAY(SELECT jsonb_array_elements_text(l->'allergens'))) THEN RETURN false; END IF;
 END IF;
 FOREACH k IN ARRAY ARRAY['max_total','max_eta_minutes','min_spice'] LOOP
  IF l?k AND (jsonb_typeof(l->k)<>'number' OR (l->>k)!~'^[0-9]+$' OR (l->>k)::numeric>2147483647) THEN RETURN false; END IF;
 END LOOP;
 IF (l->>'max_eta_minutes')::numeric=0 OR (l->>'min_spice')::numeric>5 THEN RETURN false; END IF;
 RETURN true;
END $$;
ALTER TABLE carts ADD CONSTRAINT stored_limits CHECK(valid_limits(constraints));

CREATE FUNCTION invalidate_catalogue_quote() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME='dishes' THEN
  UPDATE confirmations SET state='VOID' WHERE state='LIVE' AND cart_id IN
   (SELECT cart_id FROM cart_items WHERE dish_id=NEW.id);
 ELSE
  UPDATE confirmations SET state='VOID' WHERE state='LIVE' AND cart_id IN
   (SELECT id FROM carts WHERE restaurant_id=NEW.id);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER changed_dish AFTER UPDATE ON dishes FOR EACH ROW EXECUTE FUNCTION invalidate_catalogue_quote();
CREATE TRIGGER changed_restaurant AFTER UPDATE ON restaurants FOR EACH ROW EXECUTE FUNCTION invalidate_catalogue_quote();
