-- Correct the second RideYou administrator's display name.
-- This changes only the public display label; it does not alter Auth user IDs,
-- profile IDs, login emails, or active permissions.
do $$
begin
  if to_regclass('public.admins') is null then
    raise exception 'public.admins is missing; apply the admin role migration first';
  end if;
  update public.admins
    set display_name='Sujeet Kumar'
    where display_name in ('Sujjet Kumar','Sujeet');
  alter table public.admins drop constraint if exists admins_display_name_check;
  alter table public.admins
    add constraint admins_display_name_check
    check (display_name in ('MD Kaif','Sujeet Kumar'));
end $$;

comment on table public.admins is
  'RideYou authorized administrators: MD Kaif and Sujeet Kumar. Private auth identities remain unchanged.';
