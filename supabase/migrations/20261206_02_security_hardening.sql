-- RideYou Phase 3: tighten browser-role privileges and harden trigger functions.
-- Browser clients use Supabase Auth only; all application data access goes through
-- the server-side API using the service-role key.

-- Admin routes already read/write drivers.admin_id. The production table was
-- missing this column, causing admin driver listing/creation/claiming to fail.
alter table public.drivers
  add column if not exists admin_id uuid
  references public.admins(id) on delete set null;

create index if not exists drivers_admin_id_idx
  on public.drivers(admin_id);

-- These trigger functions use only built-in PL/pgSQL/pg_catalog facilities.
-- Pin the search path so an object in a writable schema cannot shadow a name.
alter function public.set_updated_at()
  set search_path = pg_catalog;

alter function public.guard_four_wheeler_vehicle()
  set search_path = pg_catalog;

-- Anon/authenticated do not perform direct table access in this architecture.
-- Remove unnecessary table-level grants (including TRIGGER/TRUNCATE/REFERENCES).
-- RLS remains enabled; service_role retains the backend's required privileges.
revoke all privileges on all tables in schema public
  from anon, authenticated;
