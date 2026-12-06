-- Firebase Google identity is used only for Driver sign-in.
-- Existing profiles and Supabase Auth accounts for other roles remain unchanged.
alter table public.drivers
  add column if not exists firebase_uid text;

create unique index if not exists drivers_firebase_uid_unique
  on public.drivers (firebase_uid)
  where firebase_uid is not null;

comment on column public.drivers.firebase_uid is
  'Firebase Authentication UID linked on the first successful login using the Admin-approved Google email.';

create or replace function public.driver_set_trip_status_firebase(
  p_booking_id uuid,
  p_status text,
  p_driver_id uuid,
  p_firebase_uid text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_booking public.bookings%rowtype;
begin
  if p_status not in ('started', 'completed') then
    raise exception using message = 'INVALID_DRIVER_STATUS', errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.drivers d
    where d.id = p_driver_id
      and d.firebase_uid = p_firebase_uid
      and d.active = true
      and d.verification_status = 'verified'
  ) then
    raise exception using message = 'DRIVER_NOT_AUTHORIZED', errcode = 'P0001';
  end if;

  select * into v_booking
  from public.bookings b
  where b.id = p_booking_id
    and b.driver_id = p_driver_id
  for update;

  if not found then
    raise exception using message = 'BOOKING_NOT_ASSIGNED_TO_DRIVER', errcode = 'P0001';
  end if;

  if not (
    (v_booking.status = 'assigned' and p_status = 'started')
    or (v_booking.status = 'started' and p_status = 'completed')
  ) then
    raise exception using message = 'INVALID_DRIVER_STATUS_TRANSITION', errcode = 'P0001';
  end if;

  update public.bookings
  set status = p_status
  where id = p_booking_id and driver_id = p_driver_id
  returning * into v_booking;

  insert into public.booking_events (
    booking_id, actor_profile_id, from_status, to_status, note
  ) values (
    v_booking.id, null,
    case when p_status = 'started' then 'assigned' else 'started' end,
    p_status,
    case when p_status = 'started' then 'Driver started the trip.' else 'Driver completed the trip.' end
  );

  return jsonb_build_object(
    'id', v_booking.id,
    'reference', v_booking.reference,
    'status', v_booking.status
  );
end;
$function$;

revoke execute on function public.driver_set_trip_status_firebase(uuid, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.driver_set_trip_status_firebase(uuid, text, uuid, text)
  to service_role;
