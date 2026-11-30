-- Run this migration in Supabase SQL Editor after the existing RideYou
-- customer_accounts and customer_sessions tables have been created.
-- Supabase Auth verifies email OTP; the API then links that verified identity
-- to the existing customer account. Legacy password columns remain for rollback.
alter table public.customer_accounts
  add column if not exists email text,
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null;

-- New OTP-created accounts do not need a password. Existing password accounts
-- remain valid in the database while the frontend moves to email OTP.
alter table public.customer_accounts
  alter column password_hash drop not null;

create unique index if not exists customer_accounts_email_unique
  on public.customer_accounts (lower(email))
  where email is not null;
create unique index if not exists customer_accounts_auth_user_unique
  on public.customer_accounts (auth_user_id)
  where auth_user_id is not null;

comment on column public.customer_accounts.email is 'Verified Supabase Auth email for customer OTP login.';
comment on column public.customer_accounts.auth_user_id is 'Supabase Auth user linked after email OTP verification.';
