-- RideYou vehicle photos: compressed WebP only, 180 KB maximum.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('vehicle-photos','vehicle-photos',true,184320,array['image/webp'])
on conflict (id) do update set
 public=true,
 file_size_limit=184320,
 allowed_mime_types=array['image/webp'];

-- Owners table has RLS enabled without browser SELECT access. This narrow
-- SECURITY DEFINER helper lets Storage policies verify only the caller's own
-- owner status without exposing owner records to the browser.
create or replace function public.is_verified_vehicle_owner()
returns boolean
language sql
stable
security definer
set search_path=public
as $$
 select exists(
  select 1 from public.owners
  where profile_id=auth.uid() and verification_status='verified'
 );
$$;
revoke all on function public.is_verified_vehicle_owner() from public;
grant execute on function public.is_verified_vehicle_owner() to authenticated;

drop policy if exists "Verified owners upload their vehicle photos" on storage.objects;
create policy "Verified owners upload their vehicle photos"
on storage.objects for insert to authenticated
with check (
 bucket_id='vehicle-photos'
 and (storage.foldername(name))[1]=auth.uid()::text
 and public.is_verified_vehicle_owner()
);

drop policy if exists "Verified owners delete their vehicle photos" on storage.objects;
create policy "Verified owners delete their vehicle photos"
on storage.objects for delete to authenticated
using (
 bucket_id='vehicle-photos'
 and (storage.foldername(name))[1]=auth.uid()::text
 and public.is_verified_vehicle_owner()
);
