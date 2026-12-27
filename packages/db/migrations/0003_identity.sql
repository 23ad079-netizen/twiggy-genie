-- Profile restrictions may be unresolved. Keep the dish whitelist unchanged.
CREATE FUNCTION profile_tags(tags text[]) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT cardinality(tags)=(SELECT count(DISTINCT tag) FROM unnest(tags) tag WHERE btrim(tag)<>'')
$$;
ALTER TABLE profiles DROP CONSTRAINT profiles_allergens_check,
 ADD CONSTRAINT profile_restrictions CHECK(profile_tags(allergens));
-- No credentials issued prior to Phase 3. Never infer trusted provenance for existing grants.
ALTER TABLE grants ADD COLUMN purpose text NOT NULL,
 ADD CONSTRAINT scoped_grant CHECK(
 (purpose='SESSION' AND audience='WEB' AND parent_id IS NULL) OR
 (purpose='EVAL' AND audience='MCP' AND parent_id IS NULL) OR
 (purpose IN ('HOST','GENIE') AND audience='MCP' AND parent_id IS NOT NULL));
CREATE INDEX grant_parent ON grants(parent_id) WHERE parent_id IS NOT NULL;
