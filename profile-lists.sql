-- Conserve les albums existants et autorise chaque profil à ajouter le même album.
begin;
alter table public.faceb_albums drop constraint if exists faceb_albums_source_id_key;
create unique index if not exists faceb_albums_profile_source_unique on public.faceb_albums(added_by, source_id);
commit;
