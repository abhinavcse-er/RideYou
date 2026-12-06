-- Automatically purge only completed bookings after 48 hours.
-- Active / assigned / started / cancelled bookings are never auto-purged.
create extension if not exists pg_cron;

alter table public.bookings
  add column if not exists completed_at timestamptz;

update public.bookings
set completed_at = updated_at
where status = 'completed' and completed_at is null;

create index if not exists bookings_completed_at_retention_idx
  on public.bookings (completed_at)
  where status = 'completed';

create or replace function public.set_booking_completed_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    new.completed_at := now();
  elsif new.status <> 'completed' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_bookings_completed_at on public.bookings;
create trigger trg_bookings_completed_at
before insert or update of status on public.bookings
for each row execute function public.set_booking_completed_at();

create or replace function public.purge_expired_completed_bookings()
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  deleted_count bigint;
begin
  delete from public.bookings
  where status = 'completed'
    and completed_at is not null
    and completed_at <= now() - interval '48 hours';
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.purge_expired_completed_bookings() from public, anon, authenticated;
grant execute on function public.purge_expired_completed_bookings() to service_role;

do $$
declare
  existing_job bigint;
begin
  select jobid into existing_job
  from cron.job
  where jobname = 'rideyou-purge-completed-bookings';
  if existing_job is not null then
    perform cron.unschedule(existing_job);
  end if;
  perform cron.schedule(
    'rideyou-purge-completed-bookings',
    '0 * * * *',
    'select public.purge_expired_completed_bookings();'
  );
end;
$$;
