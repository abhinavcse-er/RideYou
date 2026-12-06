-- Admin-managed vehicle photos use short-lived signed upload URLs issued by the API.
-- The bucket remains public for image display; uploads are WebP only and capped at 180 KB.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('vehicle-photos','vehicle-photos',true,184320,array['image/webp'])
on conflict (id) do update set
  public=true,
  file_size_limit=184320,
  allowed_mime_types=array['image/webp'];

-- Owner self-service uploads are retired. Admin uploads use a service-role-issued signed URL.
drop policy if exists "Verified owners upload their vehicle photos" on storage.objects;
drop policy if exists "Verified owners delete their vehicle photos" on storage.objects;
