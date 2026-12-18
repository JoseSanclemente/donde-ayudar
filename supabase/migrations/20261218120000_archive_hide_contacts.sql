-- Archive: contact columns stop being readable through the API. Table-level
-- select is replaced by a column grant that leaves every contact_* out, the
-- same pattern `pets` uses in supabase/schema.sql.
-- To reopen: `grant select on public.<table> to anon, authenticated;` for each.

begin;

revoke select on public.reports from anon, authenticated;
grant select (
  id, user_id, name, place_name, lat, lng, resources, covered, status,
  status_at, status_by, note, created_at
) on public.reports to anon, authenticated;

revoke select on public.offers from anon, authenticated;
grant select (
  id, user_id, title, detail, category, report_id, assigned_at, finished_at,
  created_at
) on public.offers to anon, authenticated;

revoke select on public.volunteers from anon, authenticated;
grant select (
  id, kind, user_id, name, notes, created_at
) on public.volunteers to anon, authenticated;

revoke select on public.centers from anon, authenticated;
grant select (
  id, type, origin, user_id, name, address, lat, lng, hours, notes, donations,
  accepting_donations, is_active, created_at, updated_at
) on public.centers to anon, authenticated;

commit;
