-- Allow Admin-managed fleet records when the public Owner workspace is not used.
alter table public.vehicles
  alter column owner_id drop not null;

alter table public.vehicles
  add column if not exists admin_id uuid references public.admins(id) on delete set null;

comment on column public.vehicles.admin_id is
  'Admin responsible for an Admin-managed vehicle that is not linked to an Owner account.';

-- Keep the existing owner-matching rule for owner-linked fleet. For Admin-managed
-- rows, require both vehicle and verified driver to belong to the same Admin.
create or replace function public.admin_assign_booking(
  p_booking_id uuid,
  p_vehicle_id uuid,
  p_driver_id uuid,
  p_ride_end_at timestamptz,
  p_admin_id uuid,
  p_actor_profile_id uuid,
  p_actor_admin_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_booking public.bookings%rowtype;
  v_vehicle public.vehicles%rowtype;
  v_driver public.drivers%rowtype;
begin
  if not exists (select 1 from public.admins where id=p_admin_id and active=true) then
    raise exception using message='ADMIN_NOT_ACTIVE', errcode='P0001';
  end if;

  select * into v_booking from public.bookings where id=p_booking_id for update;
  if not found or v_booking.status <> 'accepted' then
    raise exception using message='BOOKING_NOT_ACCEPTED', errcode='P0001';
  end if;
  if p_ride_end_at <= v_booking.ride_at then
    raise exception using message='INVALID_TRIP_END', errcode='P0001';
  end if;

  select * into v_vehicle
  from public.vehicles
  where id=p_vehicle_id
    and status='active'
    and vehicle_class in ('hatchback','sedan','suv','muv','van','luxury')
    and seats >= v_booking.passengers;
  if not found then
    raise exception using message='FOUR_WHEELER_NOT_AVAILABLE_OR_CAPACITY_LOW', errcode='P0001';
  end if;

  select * into v_driver
  from public.drivers d
  where d.id=p_driver_id
    and d.active=true
    and d.verification_status='verified'
    and d.admin_id=p_admin_id
    and (
      (v_vehicle.owner_id is not null and d.owner_id=v_vehicle.owner_id)
      or
      (v_vehicle.owner_id is null and d.owner_id is null and v_vehicle.admin_id=p_admin_id)
    );
  if not found then
    raise exception using message='DRIVER_NOT_VERIFIED_OR_ADMIN_OWNER_MISMATCH', errcode='P0001';
  end if;

  update public.bookings
  set vehicle_id=p_vehicle_id,
      driver_id=p_driver_id,
      ride_end_at=p_ride_end_at,
      status='assigned',
      admin_id=p_admin_id
  where id=p_booking_id
  returning * into v_booking;

  insert into public.booking_events (
    booking_id,actor_profile_id,actor_admin_id,from_status,to_status,note
  ) values (
    v_booking.id,p_actor_profile_id,p_actor_admin_id,'accepted','assigned',
    'Four-wheeler and verified Admin-managed driver assigned.'
  );

  return jsonb_build_object(
    'id',v_booking.id,
    'reference',v_booking.reference,
    'status',v_booking.status,
    'vehicle_id',v_booking.vehicle_id,
    'driver_id',v_booking.driver_id,
    'ride_end_at',v_booking.ride_end_at
  );
end;
$function$;
