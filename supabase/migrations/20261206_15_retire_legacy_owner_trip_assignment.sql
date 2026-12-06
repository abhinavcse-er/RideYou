-- Retire the legacy six-argument Owner-based assignment RPC.
-- The API sends all seven named arguments and only Admin-managed fleet is assignable.
drop function if exists public.admin_assign_booking(uuid, uuid, uuid, timestamptz, uuid, uuid);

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
    and admin_id=p_admin_id
    and owner_id is null
    and status='active'
    and vehicle_class in ('hatchback','sedan','suv','muv','van','luxury')
    and seats >= v_booking.passengers;
  if not found then
    raise exception using message='ADMIN_VEHICLE_NOT_AVAILABLE_OR_CAPACITY_LOW', errcode='P0001';
  end if;

  select * into v_driver
  from public.drivers d
  where d.id=p_driver_id
    and d.admin_id=p_admin_id
    and d.owner_id is null
    and d.active=true
    and d.verification_status='verified';
  if not found then
    raise exception using message='ADMIN_DRIVER_NOT_VERIFIED_OR_NOT_ASSIGNED_TO_ADMIN', errcode='P0001';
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

revoke all on function public.admin_assign_booking(uuid,uuid,uuid,timestamptz,uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.admin_assign_booking(uuid,uuid,uuid,timestamptz,uuid,uuid,uuid) to service_role;
