-- Archive: author ids stop being readable and the archive tables leave realtime.
-- To reopen: re-grant the dropped columns (pets.user_id, reports.status_by) and
-- `alter publication supabase_realtime add table public.<table>;` for each.

begin;

revoke select on public.pets from anon, authenticated;
grant select (
  id, kind, sex, photo_path, place_name, ref_code, contact_type, created_at
) on public.pets to anon, authenticated;

revoke select on public.reports from anon, authenticated;
grant select (
  id, user_id, name, place_name, lat, lng, resources, covered, status,
  status_at, note, created_at
) on public.reports to anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'reports', 'updates', 'offers', 'volunteers', 'centers', 'pets'
  ] loop
    if exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime drop table public.%I', t);
    end if;
  end loop;
end $$;

commit;
