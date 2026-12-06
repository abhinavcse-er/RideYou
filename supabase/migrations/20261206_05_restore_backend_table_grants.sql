-- Restore least-privilege backend access after the public-schema hardening migration.
-- Browser roles remain denied; only the server's service_role receives these grants.
grant select on table public.admins to service_role;

grant select, insert on table public.profiles to service_role;
grant select, insert, update on table public.owners to service_role;
grant select, insert, update on table public.drivers to service_role;
grant select, update on table public.vehicles to service_role;
grant select on table public.bookings to service_role;
