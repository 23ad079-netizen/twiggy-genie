BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='12s';
SET LOCAL lock_timeout='2s';
SELECT current_database()='twiggy_genie' AND current_user='twiggy_genie_owner'
 AND current_user=session_user AND pg_get_userbyid(datdba)=current_user
 AND current_setting('server_version_num')::int/10000=18
 AND current_setting('transaction_read_only')='on' AS target_ok
 FROM pg_database WHERE datname=current_database() \gset
\if :target_ok
SELECT current_setting('transaction_read_only') AS read_only, current_setting('server_version_num') AS version,
 current_setting('transaction_timeout') AS transaction_timeout, current_setting('client_encoding') AS encoding,
 current_setting('TimeZone') AS timezone, current_setting('DateStyle') AS date_style,
 EXISTS(SELECT FROM pg_roles WHERE rolname='twiggy_runtime') AS runtime_exists;
SELECT count(*) FILTER(WHERE state='active') AS other_active,
 count(*) FILTER(WHERE state LIKE 'idle in transaction%') AS idle_tx,
 count(*) FILTER(WHERE xact_start IS NOT NULL) AS other_tx,
 count(*) FILTER(WHERE state IS NULL) AS unknown_state
 FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid() AND backend_type='client backend';
WITH expected AS (SELECT unnest(string_to_array('twiggy_migrations users profiles grants restaurants dishes carts cart_items confirmations orders order_items order_status_history requests conversations approval_events inference_windows turns quote_envelopes rate_events seed_runs',' ')) AS tab),
actual AS (SELECT relname::text tab,relowner,relkind FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p','v','m','f','S'))
SELECT count(*) FILTER(WHERE e.tab IS NOT NULL AND a.relkind='r') AS tables_found,
 string_agg(e.tab,',') FILTER(WHERE a.relkind IS DISTINCT FROM 'r') AS missing_or_wrong,
 count(*) FILTER(WHERE e.tab IS NULL) AS extra,
 count(*) FILTER(WHERE pg_get_userbyid(relowner)<>current_user) AS foreign_owner
 FROM expected e FULL JOIN actual a USING(tab);
WITH expected(version,digest) AS (VALUES
 (1790000000000,'4314e515446eef1cb5a1728456c382310ca844dde80dfa44facd6e05177cbcd1'),
 (1790000000001,'111e00040f3773f90d08c20a47c07a2da5cbadbbedcfcb1a6f4286f3a53bf14f'),
 (1790000000002,'3d96a42420a4fecd6d2748a93b99eca751c05b2a0fac17065745655b3d956fbe'),
 (1790000000003,'6c6ab906c5c70baa2f2e55cb8e56f52a82140638aa727114915a43886bb9f441'),
 (1790000000004,'33f1964decf0c4185f3fc7b6c9f3ae28c5eb681890517e111a9fcb1132470efa'),
 (1790000000005,'f67a5ebdc36626f3fc6361a701e9c3b99de44d7c544101ec2c59ca97c3cfd2d4'))
SELECT e.version, e.digest AS expected_hash, coalesce(e.digest=m.digest,false) AS matches
 FROM expected e FULL JOIN public.twiggy_migrations m USING(version) ORDER BY e.version;
SELECT relname,pg_get_userbyid(relowner)=current_user AS owned,relrowsecurity AS rls,
 has_table_privilege(c.oid,'SELECT') AS readable,has_table_privilege(c.oid,'INSERT') AS insertable,
 count(*) FILTER(WHERE contype='p') AS pk,count(*) FILTER(WHERE contype='f') AS fk,
 count(*) FILTER(WHERE contype='u') AS uniq,count(*) FILTER(WHERE contype='c') AS checks,
 count(*) FILTER(WHERE NOT convalidated OR NOT conenforced) AS invalid,
 bool_or(contype='f' AND confrelid='public.restaurants'::regclass) AS references_restaurants
 FROM pg_class c LEFT JOIN pg_constraint k ON k.conrelid=c.oid
 WHERE relnamespace='public'::regnamespace AND relname IN ('twiggy_migrations','seed_runs','restaurants','dishes')
 GROUP BY c.oid ORDER BY relname;
SELECT (SELECT count(*) FROM public.restaurants) AS restaurants,
 (SELECT count(*) FROM public.dishes) AS dishes,(SELECT count(*) FROM public.seed_runs) AS seeds,
 (SELECT count(*)-count(DISTINCT id) FROM public.restaurants) AS duplicate_restaurants,
 (SELECT count(*)-count(DISTINCT id) FROM public.dishes) AS duplicate_dishes,
 (SELECT count(*)-count(DISTINCT source_digest) FROM public.seed_runs) AS duplicate_seeds,
 (SELECT count(*) FROM public.dishes d LEFT JOIN public.restaurants r ON d.restaurant_id=r.id WHERE r.id IS NULL) AS orphans,
 (SELECT count(*) FROM (SELECT r.id FROM public.restaurants r LEFT JOIN public.dishes d ON d.restaurant_id=r.id GROUP BY r.id HAVING count(d.id)<>25) q) AS bad_menus;
SELECT CASE WHEN source_digest='e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6'
 THEN source_digest ELSE 'unexpected' END AS source_digest,counts='{"restaurants":120,"dishes":3000}'::jsonb AS counts_match FROM public.seed_runs LIMIT 2;
-- Step 5: no password columns, session text, hostnames or unrecognized role names.
SELECT EXISTS(SELECT FROM pg_roles WHERE rolname='twiggy_runtime') AS runtime_exists,
 EXISTS(SELECT FROM pg_database d CROSS JOIN LATERAL aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) x
   WHERE d.datname=current_database() AND x.grantee=0 AND x.privilege_type='TEMPORARY') AS public_temp,
 EXISTS(SELECT FROM pg_database d CROSS JOIN LATERAL aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) x
   WHERE d.datname=current_database() AND x.grantee=0 AND x.privilege_type='CREATE') AS public_db_create,
 EXISTS(SELECT FROM pg_namespace n CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) x
   WHERE n.nspname='public' AND x.grantee=0 AND x.privilege_type='CREATE') AS public_schema_create;
SELECT rolname,rolcanlogin,rolinherit,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,
 (SELECT count(*) FROM pg_auth_members WHERE member=r.oid) AS memberships,
 (SELECT count(*) FROM pg_auth_members WHERE roleid=r.oid AND member=current_user::regrole AND admin_option) AS owner_admin,
 (SELECT count(*) FROM pg_stat_activity WHERE usesysid=r.oid) AS runtime_sessions,
 (SELECT count(*) FROM pg_shdepend WHERE refclassid='pg_authid'::regclass AND refobjid=r.oid AND deptype='o') AS owned_objects,
 has_database_privilege(r.oid,current_database(),'CONNECT') AS can_connect,
 has_database_privilege(r.oid,current_database(),'CREATE') AS db_create,
 has_database_privilege(r.oid,current_database(),'TEMP') AS db_temp,
 has_schema_privilege(r.oid,'public','USAGE') AS schema_usage,
 has_schema_privilege(r.oid,'public','CREATE') AS schema_create
 FROM pg_roles r WHERE rolname='twiggy_runtime';
SELECT CASE WHEN member=r.oid THEN 'runtime_is_member' ELSE 'member_of_runtime' END AS direction,
 CASE WHEN member=current_user::regrole THEN 'owner' WHEN member=r.oid AND roleid=to_regrole('neon_superuser')
 THEN 'neon_superuser' ELSE 'other' END AS counterpart,admin_option,inherit_option,set_option
 FROM pg_auth_members JOIN pg_roles r ON r.oid IN (roleid,member) WHERE r.rolname='twiggy_runtime';
SELECT c.relname AS relation,coalesce(a.attname::text,'*') AS scope,
 string_agg(x.privilege_type,',' ORDER BY x.privilege_type) AS direct_grants,bool_or(x.is_grantable) AS grantable
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 LEFT JOIN LATERAL (SELECT NULL::name AS attname,c.relacl AS acl UNION ALL
    SELECT attname,attacl FROM pg_attribute WHERE attrelid=c.oid AND attnum>0 AND NOT attisdropped) a ON true
 CROSS JOIN LATERAL aclexplode(a.acl) x JOIN pg_roles r ON r.oid=x.grantee
 WHERE n.nspname='public' AND r.rolname='twiggy_runtime'
 GROUP BY c.relname,a.attname ORDER BY 1,2;
\else
\echo STOP_WRONG_TARGET
\endif
ROLLBACK;
