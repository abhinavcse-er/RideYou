-- Allow the trusted RideYou API backend to delete bookings after
-- its Admin-session and admin_id ownership checks. Browser roles stay denied.
grant delete on table public.bookings to service_role;
