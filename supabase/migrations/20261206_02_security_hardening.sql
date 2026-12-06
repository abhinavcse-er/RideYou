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

-- SECURITY DEFINER RPCs are internal backend operations. PostgreSQL grants
-- EXECUTE to PUBLIC by default; explicitly limit them to the server service role.
revoke execute on function public.admin_assign_booking(uuid, uuid, uuid, timestamptz, uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.admin_quote_booking(uuid, numeric, uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.admin_set_trip_status(uuid, text, text, uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.customer_accept_booking_quote(text, text)
  from public, anon, authenticated;

grant execute on function public.admin_assign_booking(uuid, uuid, uuid, timestamptz, uuid, uuid)
  to service_role;
grant execute on function public.admin_quote_booking(uuid, numeric, uuid, uuid)
  to service_role;
grant execute on function public.admin_set_trip_status(uuid, text, text, uuid, uuid)
  to service_role;
grant execute on function public.customer_accept_booking_quote(text, text)
  to service_role;

-- Anon/authenticated do not perform direct table access in this architecture.
-- Remove unnecessary table-level grants (including TRIGGER/TRUNCATE/REFERENCES).
-- RLS remains enabled; service_role retains the backend's required privileges.
revoke all privileges on all tables in schema public
  from anon, authenticated;
