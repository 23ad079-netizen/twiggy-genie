CREATE FUNCTION canonical_tags(tags text[]) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT cardinality(tags) = (SELECT count(DISTINCT tag) FROM unnest(tags) tag
 WHERE tag IN ('peanut','tree_nut','soy','egg','shellfish','gluten','dairy'))
$$;

CREATE TABLE users (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  email text CHECK (btrim(email)<>''),
  password_hash text CHECK (btrim(password_hash)<>''),
  kind text NOT NULL CHECK (btrim(kind)<>''),
  state text NOT NULL CHECK (btrim(state)<>''),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  CHECK (kind IN ('WEB','EVAL')),
  CHECK (state IN ('ACTIVE','DISABLED')),
  CHECK ((kind='WEB' AND email IS NOT NULL AND email=lower(trim(email)) AND password_hash IS NOT NULL) OR (kind='EVAL' AND expires_at IS NOT NULL AND expires_at>created_at)),
  UNIQUE(email)
);

CREATE TABLE profiles (
  user_id uuid NOT NULL,
  address text CHECK (btrim(address)<>''),
  city text NOT NULL CHECK (btrim(city)<>''),
  lat numeric(9,6) CHECK (abs(lat)<=90),
  lng numeric(9,6) CHECK (abs(lng)<=180),
  location_source text NOT NULL CHECK (btrim(location_source)<>''),
  diet text NOT NULL CHECK (btrim(diet)<>''),
  allergens text[] NOT NULL CHECK (canonical_tags(allergens)),
  budget integer NOT NULL CHECK (budget>=0),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision>=0),
  memory_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(user_id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(user_id) REFERENCES users(id),
  CHECK (location_source IN ('PIN','CENTROID','UNSERVED')),
  CHECK ((location_source='UNSERVED' AND lat IS NULL AND lng IS NULL) OR (location_source<>'UNSERVED' AND lat IS NOT NULL AND lng IS NOT NULL)),
  CHECK (diet IN ('veg','jain','eggetarian','nonveg'))
);

CREATE TABLE grants (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  digest bytea NOT NULL CHECK (octet_length(digest)>0),
  audience text NOT NULL CHECK (btrim(audience)<>''),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  parent_id uuid,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(user_id) REFERENCES users(id),
  UNIQUE(id,user_id),
  UNIQUE(digest),
  CHECK (audience IN ('WEB','MCP')),
  CHECK (expires_at > created_at),
  CHECK (revoked_at>=created_at),
  CHECK (parent_id<>id),
  FOREIGN KEY(parent_id,user_id) REFERENCES grants(id,user_id)
);

CREATE TABLE restaurants (
  id text NOT NULL CHECK (btrim(id)<>''),
  name text NOT NULL CHECK (btrim(name)<>''),
  city text NOT NULL CHECK (btrim(city)<>''),
  cuisine text NOT NULL CHECK (btrim(cuisine)<>''),
  description_raw text NOT NULL CHECK (btrim(description_raw)<>''),
  lat numeric(9,6) NOT NULL CHECK (abs(lat)<=90),
  lng numeric(9,6) NOT NULL CHECK (abs(lng)<=180),
  rating numeric(2,1) NOT NULL CHECK (rating BETWEEN 0 AND 5),
  opens time NOT NULL,
  closes time NOT NULL,
  is_open boolean NOT NULL,
  price_band smallint NOT NULL,
  fee integer NOT NULL DEFAULT 0 CHECK (fee>=0),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision>=0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  CHECK (id ~ '^R[0-9]{3}$'),
  CHECK (price_band BETWEEN 1 AND 4),
  CHECK (opens<>closes)
);

CREATE TABLE dishes (
  id text NOT NULL CHECK (btrim(id)<>''),
  restaurant_id text NOT NULL CHECK (btrim(restaurant_id)<>''),
  name text NOT NULL CHECK (btrim(name)<>''),
  veg_type text NOT NULL CHECK (btrim(veg_type)<>''),
  jain_friendly boolean NOT NULL,
  spice_level smallint NOT NULL,
  allergens text[] NOT NULL CHECK (canonical_tags(allergens)),
  price integer NOT NULL CHECK (price>=0),
  prep_minutes integer NOT NULL CHECK (prep_minutes>=0),
  rating numeric(2,1) NOT NULL CHECK (rating BETWEEN 0 AND 5),
  available boolean NOT NULL DEFAULT true,
  revision bigint NOT NULL DEFAULT 0 CHECK (revision>=0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(restaurant_id) REFERENCES restaurants(id),
  CHECK (id ~ '^D[0-9]{4}$'),
  CHECK (veg_type IN ('veg','egg','nonveg')),
  CHECK (NOT jain_friendly OR veg_type='veg'),
  CHECK (spice_level BETWEEN 0 AND 5),
  CHECK (prep_minutes>0),
  UNIQUE(id,restaurant_id)
);

CREATE TABLE carts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  restaurant_id text CHECK (btrim(restaurant_id)<>''),
  state text NOT NULL CHECK (btrim(state)<>''),
  version bigint NOT NULL CHECK (version>=0),
  policy_revision bigint NOT NULL CHECK (policy_revision>=0),
  constraints jsonb NOT NULL CHECK (jsonb_typeof(constraints)='object'),
  policy_blocked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(user_id) REFERENCES users(id),
  UNIQUE(id,user_id),
  UNIQUE(id,restaurant_id),
  FOREIGN KEY(restaurant_id) REFERENCES restaurants(id),
  CHECK (state IN ('ACTIVE','CHECKED_OUT','ABANDONED'))
);

CREATE TABLE cart_items (
  cart_id uuid NOT NULL,
  dish_id text NOT NULL CHECK (btrim(dish_id)<>''),
  restaurant_id text NOT NULL CHECK (btrim(restaurant_id)<>''),
  quantity integer NOT NULL CHECK (quantity>=0),
  observed_price integer NOT NULL CHECK (observed_price>=0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(cart_id,dish_id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(cart_id,restaurant_id) REFERENCES carts(id,restaurant_id),
  FOREIGN KEY(dish_id,restaurant_id) REFERENCES dishes(id,restaurant_id),
  CHECK (quantity BETWEEN 1 AND 99)
);

CREATE TABLE confirmations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  cart_id uuid NOT NULL,
  cart_version bigint NOT NULL CHECK (cart_version>=0),
  profile_revision bigint NOT NULL CHECK (profile_revision>=0),
  policy_revision bigint NOT NULL CHECK (policy_revision>=0),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot)='object'),
  digest bytea NOT NULL CHECK (octet_length(digest)>0),
  stage text NOT NULL CHECK (btrim(stage)<>''),
  state text NOT NULL CHECK (btrim(state)<>''),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  prior_id uuid,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  UNIQUE(id,user_id),
  UNIQUE(id,user_id,cart_id),
  FOREIGN KEY(cart_id,user_id) REFERENCES carts(id,user_id),
  UNIQUE(digest),
  UNIQUE(prior_id),
  FOREIGN KEY(prior_id,user_id,cart_id) REFERENCES confirmations(id,user_id,cart_id),
  CHECK ((stage='FINAL' AND prior_id IS NULL) OR (stage='EXTRA' AND prior_id IS NOT NULL AND prior_id<>id)),
  CHECK (state IN ('LIVE','USED','VOID','EXPIRED')),
  CHECK (expires_at > created_at),
  CHECK ((state='USED')=(used_at IS NOT NULL)),
  CHECK (used_at>=created_at AND used_at<expires_at)
);

CREATE TABLE orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  cart_id uuid NOT NULL,
  confirmation_id uuid NOT NULL,
  restaurant_id text NOT NULL CHECK (btrim(restaurant_id)<>''),
  status text NOT NULL CHECK (btrim(status)<>''),
  address_snapshot jsonb NOT NULL CHECK (jsonb_typeof(address_snapshot)='object'),
  subtotal integer NOT NULL CHECK (subtotal>=0),
  fee integer NOT NULL DEFAULT 0 CHECK (fee>=0),
  total integer NOT NULL CHECK (total>=0),
  eta_minutes integer NOT NULL CHECK (eta_minutes>=0),
  next_due_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  UNIQUE(id,user_id),
  UNIQUE(id,restaurant_id),
  UNIQUE(cart_id),
  UNIQUE(confirmation_id),
  FOREIGN KEY(confirmation_id,user_id,cart_id) REFERENCES confirmations(id,user_id,cart_id),
  FOREIGN KEY(restaurant_id) REFERENCES restaurants(id),
  FOREIGN KEY(cart_id,restaurant_id) REFERENCES carts(id,restaurant_id),
  CHECK (status IN ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED','CANCELLED')),
  CHECK (total=subtotal::bigint+fee),
  CHECK (next_due_at>=created_at)
);

CREATE TABLE order_items (
  order_id uuid NOT NULL,
  dish_id text NOT NULL CHECK (btrim(dish_id)<>''),
  restaurant_id text NOT NULL CHECK (btrim(restaurant_id)<>''),
  name text NOT NULL CHECK (btrim(name)<>''),
  unit_price integer NOT NULL CHECK (unit_price>=0),
  quantity integer NOT NULL CHECK (quantity>=0),
  line_total integer NOT NULL CHECK (line_total>=0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(order_id,dish_id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(order_id,restaurant_id) REFERENCES orders(id,restaurant_id),
  FOREIGN KEY(dish_id,restaurant_id) REFERENCES dishes(id,restaurant_id),
  CHECK (quantity>0),
  CHECK (line_total=quantity::bigint*unit_price)
);

CREATE TABLE order_status_history (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  seq integer NOT NULL CHECK (seq>=0),
  status text NOT NULL CHECK (btrim(status)<>''),
  actor text NOT NULL CHECK (btrim(actor)<>''),
  occurred_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(order_id) REFERENCES orders(id),
  UNIQUE(order_id,seq),
  UNIQUE(order_id,status),
  CHECK (status IN ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED','CANCELLED')),
  CHECK (actor IN ('SYSTEM','USER')),
  CHECK (seq>0)
);

CREATE TABLE requests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  operation text NOT NULL CHECK (btrim(operation)<>''),
  key text NOT NULL CHECK (btrim(key)<>''),
  payload_digest bytea NOT NULL CHECK (octet_length(payload_digest)>0),
  outcome text NOT NULL CHECK (btrim(outcome)<>''),
  cart_id uuid,
  order_id uuid,
  before_version bigint CHECK (before_version>=0),
  merged_version bigint CHECK (merged_version>=0),
  result_version bigint CHECK (result_version>=0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(cart_id,user_id) REFERENCES carts(id,user_id),
  FOREIGN KEY(order_id,user_id) REFERENCES orders(id,user_id),
  UNIQUE(user_id,operation,key)
);

CREATE TABLE conversations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  state text NOT NULL CHECK (btrim(state)<>''),
  focus_dish text CHECK (btrim(focus_dish)<>''),
  last_cart_version bigint CHECK (last_cart_version>=0),
  pending_confirmation uuid,
  turn bigint NOT NULL CHECK (turn>=0),
  redacted_context jsonb NOT NULL CHECK (jsonb_typeof(redacted_context)='object'),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(user_id) REFERENCES users(id),
  UNIQUE(id,user_id),
  FOREIGN KEY(focus_dish) REFERENCES dishes(id),
  FOREIGN KEY(pending_confirmation,user_id) REFERENCES confirmations(id,user_id)
);

CREATE TABLE approval_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  confirmation_id uuid NOT NULL,
  source text NOT NULL CHECK (btrim(source)<>''),
  turn_id uuid NOT NULL,
  approved_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(confirmation_id,user_id) REFERENCES confirmations(id,user_id),
  UNIQUE(confirmation_id),
  UNIQUE(user_id,turn_id),
  CHECK (source IN ('GENIE','HOST'))
);

CREATE TABLE inference_windows (
  provider text NOT NULL CHECK (btrim(provider)<>''),
  model text NOT NULL CHECK (btrim(model)<>''),
  window_start timestamptz NOT NULL,
  interval_kind text NOT NULL CHECK (btrim(interval_kind)<>''),
  reserved_requests bigint NOT NULL CHECK (reserved_requests>=0),
  reserved_tokens bigint NOT NULL CHECK (reserved_tokens>=0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(provider,model,window_start,interval_kind),
  CHECK(updated_at>=created_at)
);

CREATE TABLE turns (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  conversation_id uuid NOT NULL,
  turn_id uuid NOT NULL,
  input_digest bytea NOT NULL CHECK (octet_length(input_digest)>0),
  expected_revision bigint NOT NULL CHECK (expected_revision>=0),
  state text NOT NULL CHECK (btrim(state)<>''),
  lease_until timestamptz NOT NULL,
  fence bigint NOT NULL CHECK (fence>=0),
  receipt_key text CHECK (btrim(receipt_key)<>''),
  redacted_result jsonb CHECK (jsonb_typeof(redacted_result)='object'),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(conversation_id,user_id) REFERENCES conversations(id,user_id),
  UNIQUE(user_id,turn_id),
  CHECK (state IN ('CLAIMED','DONE','FAILED')),
  CHECK (lease_until>=created_at)
);

CREATE TABLE quote_envelopes (
  confirmation_id uuid NOT NULL,
  user_id uuid NOT NULL,
  conversation_id uuid NOT NULL,
  display_id uuid NOT NULL,
  ciphertext bytea NOT NULL CHECK (octet_length(ciphertext)>0),
  nonce bytea NOT NULL CHECK (octet_length(nonce)>0),
  key_version text NOT NULL CHECK (btrim(key_version)<>''),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(confirmation_id),
  CHECK(updated_at>=created_at),
  FOREIGN KEY(confirmation_id,user_id) REFERENCES confirmations(id,user_id),
  FOREIGN KEY(conversation_id,user_id) REFERENCES conversations(id,user_id),
  UNIQUE(display_id),
  UNIQUE(key_version,nonce),
  CHECK (expires_at > created_at)
);

CREATE TABLE rate_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  bucket_digest bytea NOT NULL CHECK (octet_length(bucket_digest)>0),
  operation text NOT NULL CHECK (btrim(operation)<>''),
  reserved_at timestamptz NOT NULL,
  units integer NOT NULL CHECK (units>=0),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  CHECK (units>0),
  CHECK (expires_at>reserved_at)
);

CREATE TABLE seed_runs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  source_digest text NOT NULL CHECK (btrim(source_digest)<>''),
  counts jsonb NOT NULL CHECK (jsonb_typeof(counts)='object'),
  imported_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(id),
  CHECK(updated_at>=created_at),
  UNIQUE(source_digest),
  CHECK (source_digest ~ '^[a-f0-9]{64}$')
);
