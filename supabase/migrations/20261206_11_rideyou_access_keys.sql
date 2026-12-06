-- One-time generated RideYou Keys replace Customer password/OTP and Driver Google sign-in.
-- Only the trusted Render API (service_role) may read or write key hashes and sessions.

alter table public.customer_accounts
  alter column password_hash drop not null,
  add column if not exists access_key_hash text;

create unique index if not exists customer_accounts_access_key_hash_unique
  on public.customer_accounts(access_key_hash)
  where access_key_hash is not null;

alter table public.drivers
  add column if not exists access_key_hash text;

create unique index if not exists drivers_access_key_hash_unique
  on public.drivers(access_key_hash)
  where access_key_hash is not null;

create table if not exists public.driver_sessions (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists driver_sessions_expiry_idx on public.driver_sessions(expires_at);
create index if not exists driver_sessions_driver_idx on public.driver_sessions(driver_id);

alter table public.driver_sessions enable row level security;
revoke all on public.driver_sessions from anon, authenticated;
grant select, insert, update, delete on public.driver_sessions to service_role;

-- Credential hashes are never readable from the browser Data API.
revoke all on public.customer_accounts from anon, authenticated;
revoke all on public.drivers from anon, authenticated;
grant select, insert, update, delete on public.customer_accounts to service_role;
grant select, insert, update, delete on public.drivers to service_role;

create or replace function public.driver_set_trip_status_access_key(
  p_booking_id uuid,
  p_status text,
  p_driver_id uuid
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
    select 1 from public.drivers d
    where d.id = p_driver_id
      and d.active = true
      and d.verification_status = 'verified'
      and d.access_key_hash is not null
  ) then
    raise exception using message = 'DRIVER_NOT_AUTHORIZED', errcode = 'P0001';
  end if;

  select * into v_booking
  from public.bookings b
  where b.id = p_booking_id and b.driver_id = p_driver_id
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

revoke execute on function public.driver_set_trip_status_access_key(uuid, text, uuid)
  from public, anon, authenticated;
grant execute on function public.driver_set_trip_status_access_key(uuid, text, uuid)
  to service_role;
