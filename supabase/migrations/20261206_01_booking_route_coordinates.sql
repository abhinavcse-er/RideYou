alter table public.bookings
  add column if not exists pickup_lat double precision,
  add column if not exists pickup_lon double precision,
  add column if not exists destination_lat double precision,
  add column if not exists destination_lon double precision;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.bookings'::regclass and conname='bookings_pickup_coordinates_pair_check') then
    alter table public.bookings add constraint bookings_pickup_coordinates_pair_check
      check ((pickup_lat is null) = (pickup_lon is null));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.bookings'::regclass and conname='bookings_destination_coordinates_pair_check') then
    alter table public.bookings add constraint bookings_destination_coordinates_pair_check
      check ((destination_lat is null) = (destination_lon is null));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.bookings'::regclass and conname='bookings_latitude_range_check') then
    alter table public.bookings add constraint bookings_latitude_range_check
      check ((pickup_lat is null or pickup_lat between -90 and 90) and (destination_lat is null or destination_lat between -90 and 90));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.bookings'::regclass and conname='bookings_longitude_range_check') then
    alter table public.bookings add constraint bookings_longitude_range_check
      check ((pickup_lon is null or pickup_lon between -180 and 180) and (destination_lon is null or destination_lon between -180 and 180));
  end if;
end $$;
