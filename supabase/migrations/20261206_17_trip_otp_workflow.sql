create table if not exists public.booking_trip_otps (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  stage text not null check (stage in ('pickup','customer_completion','admin_completion')),
  code text not null check (code ~ '^[0-9]{4}$'),
  expires_at timestamptz not null,
  used_at timestamptz,
  attempts integer not null default 0 check (attempts between 0 and 5),
  created_at timestamptz not null default now(),
  primary key (booking_id, stage)
);

alter table public.booking_trip_otps enable row level security;
revoke all on public.booking_trip_otps from public, anon, authenticated;
grant all on public.booking_trip_otps to service_role;

create index if not exists booking_trip_otps_expiry_idx
  on public.booking_trip_otps (expires_at)
  where used_at is null;

create or replace function public.consume_booking_trip_otp(
  p_booking_id uuid,
  p_stage text,
  p_code text
)
returns boolean
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  otp_row public.booking_trip_otps%rowtype;
begin
  if p_stage not in ('pickup','customer_completion','admin_completion')
     or p_code !~ '^[0-9]{4}$' then
    return false;
  end if;

  select * into otp_row
  from public.booking_trip_otps
  where booking_id = p_booking_id and stage = p_stage
  for update;

  if not found
     or otp_row.used_at is not null
     or otp_row.expires_at <= now()
     or otp_row.attempts >= 5 then
    return false;
  end if;

  if otp_row.code <> p_code then
    update public.booking_trip_otps
      set attempts = least(attempts + 1, 5)
      where booking_id = p_booking_id and stage = p_stage;
    return false;
  end if;

  update public.booking_trip_otps
    set used_at = now()
    where booking_id = p_booking_id and stage = p_stage;

  return true;
end;
$$;

revoke all on function public.consume_booking_trip_otp(uuid,text,text) from public, anon, authenticated;
grant execute on function public.consume_booking_trip_otp(uuid,text,text) to service_role;
