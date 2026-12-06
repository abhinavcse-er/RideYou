-- Store the email used by an Admin-provisioned Driver Auth account.
-- Existing Driver rows remain valid with a NULL email until they are linked.
alter table public.drivers
  add column if not exists email text;

create unique index if not exists drivers_email_unique
  on public.drivers (lower(email))
  where email is not null;

comment on column public.drivers.email is
  'Email for the Admin-provisioned Supabase Auth identity used by the Driver login portal.';
