BEGIN READ ONLY;
SET LOCAL statement_timeout='8s';
DO $checks$
DECLARE cmd text;
BEGIN
 IF current_database()<>'twiggy_genie' OR current_user<>'twiggy_runtime' OR session_user<>current_user OR current_setting('transaction_read_only')<>'on' THEN RAISE EXCEPTION 'Wrong target'; END IF;
 FOREACH cmd IN ARRAY ARRAY[
 'UPDATE public.turns SET fence=1',
 'UPDATE public.quote_envelopes SET ciphertext=NULL',
 'UPDATE public.dishes SET price=0',
 'UPDATE public.orders SET total=0',
 'DELETE FROM public.orders',
 'UPDATE public.users SET state=NULL',
 'UPDATE public.twiggy_migrations SET digest=NULL',
 'DELETE FROM public.conversations',
 'UPDATE public.inference_windows SET model=NULL'
 ] LOOP
 BEGIN
 EXECUTE 'EXPLAIN (COSTS OFF) '||cmd;
 RAISE EXCEPTION 'Unexpected permission on %',cmd;
 EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE '42501 %',cmd;
 END;
 END LOOP;
END $checks$;
ROLLBACK;
