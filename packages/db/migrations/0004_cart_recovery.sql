-- Keep the original hard-limit validator for numeric fields and known exclusions.
-- Unresolved profile-style labels require a durable block until explicit clarification.
CREATE FUNCTION blocked_tags(v jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT jsonb_typeof(v)='array' AND NOT EXISTS (
 SELECT 1 FROM jsonb_array_elements(v) t WHERE jsonb_typeof(t)<>'string'
 ) AND profile_tags(ARRAY(SELECT jsonb_array_elements_text(v)))
$$;
ALTER TABLE carts DROP CONSTRAINT stored_limits,
 ADD CONSTRAINT stored_limits CHECK (
 valid_limits(constraints) OR (policy_blocked AND constraints?'allergens'
 AND blocked_tags(constraints->'allergens') AND valid_limits(constraints-'allergens'))
 );
ALTER TABLE requests ADD COLUMN edit_context jsonb CHECK (jsonb_typeof(edit_context)='object');
