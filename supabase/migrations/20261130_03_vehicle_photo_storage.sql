-- RideYou vehicle photos: compressed WebP only, 180 KB maximum.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('vehicle-photos','vehicle-photos',true,184320,array['image/webp'])
on conflict (id) do update set
 public=true,
 file_size_limit=184320,
 allowed_mime_types=array['image/webp'];

drop policy if exists "Verified owners upload their vehicle photos" on storage.objects;
create policy "Verified owners upload their vehicle photos"
on storage.objects for insert to authenticated
with check (
 bucket_id='vehicle-photos'
 and (storage.foldername(name))[1]=auth.uid()::text
 and exists(select 1 from public.owners o where o.profile_id=auth.uid() and o.verification_status='verified')
);

drop policy if exists "Verified owners delete their vehicle photos" on storage.objects;
create policy "Verified owners delete their vehicle photos"
on storage.objects for delete to authenticated
using (
 bucket_id='vehicle-photos'
 and (storage.foldername(name))[1]=auth.uid()::text
 and exists(select 1 from public.owners o where o.profile_id=auth.uid() and o.verification_status='verified')
);
