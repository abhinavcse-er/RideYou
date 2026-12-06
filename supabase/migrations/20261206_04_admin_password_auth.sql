-- Password-only Admin identities. No synthetic Supabase Auth users are created.
alter table public.admins alter column profile_id drop not null;
alter table public.admins drop constraint if exists mediators_display_name_check;
alter table public.admins add constraint admins_display_name_check check (display_name in ('MD Kaif', 'Sujeet Kumar'));
alter table public.admins add column if not exists email text;
alter table public.admins add column if not exists email_verified_at timestamptz;
create unique index if not exists admins_email_unique on public.admins (lower(email)) where email is not null;

insert into public.admins (id, profile_id, display_name, active)
values
  ('e5e66f08-8b8c-4b27-88f4-0e41b0b8c101', null, 'MD Kaif', true),
  ('e5e66f08-8b8c-4b27-88f4-0e41b0b8c102', null, 'Sujeet Kumar', true)
on conflict (id) do update
set display_name = excluded.display_name, active = true;

alter table public.booking_events
  add column if not exists actor_admin_id uuid references public.admins(id) on delete set null;
create index if not exists booking_events_actor_admin_id_idx on public.booking_events(actor_admin_id);

create or replace function public.admin_quote_booking(
  p_booking_id uuid, p_fare numeric, p_admin_id uuid,
  p_actor_profile_id uuid, p_actor_admin_id uuid
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public
as $function$
declare v_booking public.bookings%rowtype;
begin
  if p_fare < 0 or p_fare > 1000000 then
    raise exception using message='INVALID_FARE', errcode='P0001';
  end if;
  if not exists (select 1 from public.admins where id=p_admin_id and active=true) then
    raise exception using message='ADMIN_NOT_ACTIVE', errcode='P0001';
  end if;
  update public.bookings
    set quoted_fare=p_fare,status='quoted',quoted_at=now(),admin_id=p_admin_id
    where id=p_booking_id and status='requested'
    returning * into v_booking;
  if not found then
    raise exception using message='BOOKING_NOT_QUOTABLE', errcode='P0001';
  end if;
  insert into public.booking_events(booking_id,actor_profile_id,actor_admin_id,from_status,to_status,note)
    values(v_booking.id,p_actor_profile_id,p_actor_admin_id,'requested','quoted','Fare quoted: '||p_fare::text);
  return jsonb_build_object('id',v_booking.id,'reference',v_booking.reference,'status',v_booking.status,'quoted_fare',v_booking.quoted_fare);
end;
$function$;

create or replace function public.admin_assign_booking(
  p_booking_id uuid, p_vehicle_id uuid, p_driver_id uuid,
  p_ride_end_at timestamptz, p_admin_id uuid,
  p_actor_profile_id uuid, p_actor_admin_id uuid
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public
as $function$
declare v_booking public.bookings%rowtype; v_vehicle public.vehicles%rowtype; v_driver public.drivers%rowtype;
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
  select * into v_vehicle from public.vehicles
    where id=p_vehicle_id and status='active'
      and vehicle_class in ('hatchback','sedan','suv','muv','van','luxury')
      and seats >= v_booking.passengers;
  if not found then
    raise exception using message='FOUR_WHEELER_NOT_AVAILABLE_OR_CAPACITY_LOW', errcode='P0001';
  end if;
  select * into v_driver from public.drivers
    where id=p_driver_id and active=true and verification_status='verified'
      and owner_id=v_vehicle.owner_id;
  if not found then
    raise exception using message='DRIVER_NOT_VERIFIED_OR_OWNER_MISMATCH', errcode='P0001';
  end if;
  update public.bookings set vehicle_id=p_vehicle_id,driver_id=p_driver_id,
    ride_end_at=p_ride_end_at,status='assigned',admin_id=p_admin_id
    where id=p_booking_id returning * into v_booking;
  insert into public.booking_events(booking_id,actor_profile_id,actor_admin_id,from_status,to_status,note)
    values(v_booking.id,p_actor_profile_id,p_actor_admin_id,'accepted','assigned','Vehicle and driver assigned.');
  return jsonb_build_object('id',v_booking.id,'reference',v_booking.reference,'status',v_booking.status,
    'vehicle_id',v_booking.vehicle_id,'driver_id',v_booking.driver_id,'ride_end_at',v_booking.ride_end_at);
end;
$function$;

create or replace function public.admin_set_trip_status(
  p_booking_id uuid, p_status text, p_note text, p_admin_id uuid,
  p_actor_profile_id uuid, p_actor_admin_id uuid
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public
as $function$
declare v_booking public.bookings%rowtype; v_old_status text;
begin
  if not exists (select 1 from public.admins where id=p_admin_id and active=true) then
    raise exception using message='ADMIN_NOT_ACTIVE', errcode='P0001';
  end if;
  select * into v_booking from public.bookings where id=p_booking_id for update;
  if not found then raise exception using message='BOOKING_NOT_FOUND', errcode='P0001'; end if;
  v_old_status:=v_booking.status;
  if not ((v_old_status='assigned' and p_status in ('started','cancelled'))
       or (v_old_status='started' and p_status in ('completed','cancelled'))) then
    raise exception using message='INVALID_TRIP_STATUS_TRANSITION', errcode='P0001';
  end if;
  update public.bookings set status=p_status,
    cancellation_reason=case when p_status='cancelled' then p_note else null end,
    admin_id=p_admin_id where id=p_booking_id returning * into v_booking;
  insert into public.booking_events(booking_id,actor_profile_id,actor_admin_id,from_status,to_status,note)
    values(v_booking.id,p_actor_profile_id,p_actor_admin_id,v_old_status,p_status,nullif(p_note,''));
  return jsonb_build_object('id',v_booking.id,'reference',v_booking.reference,'status',v_booking.status);
end;
$function$;

revoke all on function public.admin_quote_booking(uuid,numeric,uuid,uuid,uuid) from public, anon, authenticated;
revoke all on function public.admin_assign_booking(uuid,uuid,uuid,timestamptz,uuid,uuid,uuid) from public, anon, authenticated;
revoke all on function public.admin_set_trip_status(uuid,text,text,uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.admin_quote_booking(uuid,numeric,uuid,uuid,uuid) to service_role;
grant execute on function public.admin_assign_booking(uuid,uuid,uuid,timestamptz,uuid,uuid,uuid) to service_role;
grant execute on function public.admin_set_trip_status(uuid,text,text,uuid,uuid,uuid) to service_role;
