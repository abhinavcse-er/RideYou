-- Public booking creation is performed only by the trusted Render API service_role.
-- Browser roles must not receive direct INSERT access to bookings.
grant insert on table public.bookings to service_role;
