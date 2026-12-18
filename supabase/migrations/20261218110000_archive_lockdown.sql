-- Archive lockdown: the site is read-only. Drops every write policy the browser
-- used and revokes the communal RPCs. Select policies and row data are untouched.
-- To reopen, re-run the matching blocks of supabase/schema.sql.

begin;

drop policy if exists "cada quien inserta lo suyo" on public.reports;
drop policy if exists "cada quien borra lo suyo" on public.reports;

drop policy if exists "cada quien publica lo suyo" on public.updates;
drop policy if exists "cada quien borra su novedad" on public.updates;

drop policy if exists "cada quien ofrece lo suyo" on public.offers;
drop policy if exists "cada quien retira su oferta" on public.offers;

drop policy if exists "cada quien se inscribe a sí misma" on public.volunteers;
drop policy if exists "cada quien retira su inscripción" on public.volunteers;

drop policy if exists "the community registers collection points" on public.centers;
drop policy if exists "authors delete their own center" on public.centers;

drop policy if exists "anyone publishes a pet they found" on public.pets;
drop policy if exists "authors delete their own pet" on public.pets;

drop policy if exists "anyone uploads a pet photo" on storage.objects;
drop policy if exists "authors delete their own pet photo" on storage.objects;

revoke execute on function public.set_resource_covered(uuid[], text, boolean) from anon, authenticated;
revoke execute on function public.set_report_status(uuid[], text) from anon, authenticated;
revoke execute on function public.assign_offer(uuid, uuid) from anon, authenticated;
revoke execute on function public.set_offer_finished(uuid, boolean) from anon, authenticated;
revoke execute on function public.confirm_center(text) from anon, authenticated;
revoke execute on function public.pet_contact(uuid) from anon, authenticated;

commit;
