-- Only called inside the guarded owner transaction. Never pass the real password here.
-- Reading the disposable value from the process keeps it out of argv and disk.
\getenv disposable TWIGGY_DISPOSABLE
\if :create_new
CREATE ROLE twiggy_runtime NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'disposable';
\else
ALTER ROLE twiggy_runtime NOLOGIN PASSWORD :'disposable';
\endif
\unset disposable
