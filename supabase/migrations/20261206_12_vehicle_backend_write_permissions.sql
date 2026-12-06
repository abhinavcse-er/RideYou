-- Keep browser roles denied; only the trusted Render API can mutate fleet rows.
grant insert, delete on table public.vehicles to service_role;
