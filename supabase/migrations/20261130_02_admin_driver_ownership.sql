-- Assign every newly registered driver to the Admin who creates the record.
-- Existing driver rows remain unassigned until an Admin claims them in the dashboard.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid='public.admins'::regclass and contype='c'
      and pg_get_constraintdef(oid) ilike '%display_name%'
  loop
    execute format('alter table public.admins drop constraint %I',c.conname);
  end loop;
end $$;

update public.admins
set display_name=case
  when display_name='Booking Manager' then 'MD Kaif'
  when display_name='Booking Sahayak' then 'Sujjet Kumar'
  else display_name end;

alter table public.admins
  add constraint admins_display_name_check
  check (display_name in ('MD Kaif','Sujjet Kumar'));

alter table public.drivers
  add column if not exists admin_id uuid references public.admins(id) on delete set null;

create index if not exists drivers_admin_id_idx on public.drivers(admin_id);

-- Keep assignment atomic: a booking can only use a driver managed by the
-- Admin performing that assignment, as well as a driver belonging to the
-- selected vehicle owner.
create or replace function public.admin_assign_booking(
  p_booking_id uuid, p_vehicle_id uuid, p_driver_id uuid, p_ride_end_at timestamptz,
  p_admin_id uuid, p_actor_profile_id uuid
) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_booking public.bookings%rowtype; v_vehicle public.vehicles%rowtype; v_driver public.drivers%rowtype;
begin
  select * into v_booking from public.bookings where id=p_booking_id for update;
  if not found or v_booking.status <> 'accepted' then
    raise exception using message='BOOKING_NOT_ACCEPTED', errcode='P0001';
  end if;
  if p_ride_end_at <= v_booking.ride_at then
    raise exception using message='INVALID_TRIP_END', errcode='P0001';
  end if;
  select * into v_vehicle from public.vehicles
    where id=p_vehicle_id and status='active'
      and vehicle_class in ('hatchback','sedan','suv','muv','van','luxury')
      and seats >= v_booking.passengers;
  if not found then
    raise exception using message='FOUR_WHEELER_NOT_AVAILABLE_OR_CAPACITY_LOW', errcode='P0001';
  end if;
  select * into v_driver from public.drivers
    where id=p_driver_id and active=true and verification_status='verified'
      and owner_id=v_vehicle.owner_id and admin_id=p_admin_id;
  if not found then
    raise exception using message='DRIVER_NOT_VERIFIED_OR_ADMIN_OWNER_MISMATCH', errcode='P0001';
  end if;
  update public.bookings set vehicle_id=p_vehicle_id,driver_id=p_driver_id,
    ride_end_at=p_ride_end_at,status='assigned',admin_id=p_admin_id
    where id=p_booking_id returning * into v_booking;
  insert into public.booking_events(booking_id,actor_profile_id,from_status,to_status,note)
    values(v_booking.id,p_actor_profile_id,'accepted','assigned','Vehicle and Admin-managed driver assigned.');
  return jsonb_build_object('id',v_booking.id,'reference',v_booking.reference,'status',v_booking.status,
    'vehicle_id',v_booking.vehicle_id,'driver_id',v_booking.driver_id,'ride_end_at',v_booking.ride_end_at);
end;
$$;

comment on column public.drivers.admin_id is 'The single RideYou Admin responsible for this driver.';
