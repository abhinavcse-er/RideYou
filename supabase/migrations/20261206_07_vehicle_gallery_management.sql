-- RideYou: two-photo vehicle gallery and management indexes.
alter table public.vehicles
  add column if not exists photo_path_2 text;

alter table public.vehicles
  add constraint vehicles_photo_path_2_format_check
  check (photo_path_2 is null or photo_path_2 ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\\.webp$')
  not valid;

create index if not exists vehicles_owner_created_idx
  on public.vehicles(owner_id, created_at desc);
create index if not exists drivers_owner_created_idx
  on public.drivers(owner_id, created_at desc);

comment on column public.vehicles.photo_path_2 is
  'Optional second compressed WebP photo (side/interior view) in vehicle-photos bucket.';
