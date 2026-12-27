-- Reviewed separately from the original grants. Run only after explicit approval.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='8s';
DO $$ BEGIN
 IF current_database()<>'twiggy_genie' OR current_user<>'twiggy_genie_owner' OR session_user<>current_user
 OR NOT EXISTS(SELECT FROM pg_database WHERE datname=current_database() AND datdba=current_user::regrole)
 OR NOT EXISTS(SELECT FROM pg_roles WHERE rolname='twiggy_runtime' AND rolcanlogin AND NOT (rolsuper OR rolinherit OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls))
 OR EXISTS(SELECT FROM pg_auth_members WHERE member='twiggy_runtime'::regrole)
 THEN RAISE EXCEPTION 'Wrong target or unsafe role'; END IF;
END $$;
-- BEGIN DELTA
GRANT SELECT, INSERT (id,user_id,state,turn,redacted_context), UPDATE (state,turn,redacted_context,focus_dish,last_cart_version,pending_confirmation) ON public.conversations TO twiggy_runtime;
GRANT SELECT, INSERT (id,user_id,conversation_id,turn_id,input_digest,expected_revision,state,lease_until,fence,receipt_key,redacted_result), UPDATE (state,redacted_result) ON public.turns TO twiggy_runtime;
GRANT SELECT (provider,model,window_start,interval_kind,reserved_requests,reserved_tokens), INSERT (provider,model,window_start,interval_kind,reserved_requests,reserved_tokens), UPDATE (reserved_requests,reserved_tokens) ON public.inference_windows TO twiggy_runtime;
GRANT SELECT, INSERT (confirmation_id,user_id,conversation_id,display_id,ciphertext,nonce,key_version,expires_at,created_at,updated_at), UPDATE (updated_at) ON public.quote_envelopes TO twiggy_runtime;
COMMIT;
