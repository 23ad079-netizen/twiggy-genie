CREATE FUNCTION protect_confirmation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.state <> 'LIVE' OR NEW.state = 'LIVE' OR
   (to_jsonb(NEW)-ARRAY['state','used_at','updated_at']) IS DISTINCT FROM
   (to_jsonb(OLD)-ARRAY['state','used_at','updated_at']) THEN
   RAISE EXCEPTION 'immutable confirmation' USING ERRCODE='23514';
 END IF;
 DELETE FROM quote_envelopes WHERE confirmation_id=OLD.id AND user_id=OLD.user_id;
 RETURN NEW;
END $$;
CREATE TRIGGER confirmation_guard BEFORE UPDATE ON confirmations FOR EACH ROW EXECUTE FUNCTION protect_confirmation();
CREATE INDEX envelope_expiry ON quote_envelopes(expires_at);
