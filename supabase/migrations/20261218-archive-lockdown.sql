-- Archive lockdown: the site is read-only. Drops every write policy the browser
-- used and revokes the communal RPCs. Select policies and row data are untouched.
-- To reopen, re-run the matching blocks of supabase/schema.sql.

begin;

drop policy "cada quien inserta lo suyo" on public.reports;
drop policy "cada quien borra lo suyo" on public.reports;

drop policy "cada quien publica lo suyo" on public.updates;
drop policy "cada quien borra su novedad" on public.updates;

drop policy "cada quien ofrece lo suyo" on public.offers;
drop policy "cada quien retira su oferta" on public.offers;

drop policy "cada quien se inscribe a sí misma" on public.volunteers;
drop policy "cada quien retira su inscripción" on public.volunteers;

drop policy "the community registers collection points" on public.centers;
drop policy "authors delete their own center" on public.centers;

drop policy "anyone publishes a pet they found" on public.pets;
drop policy "authors delete their own pet" on public.pets;

drop policy "anyone uploads a pet photo" on storage.objects;
drop policy "authors delete their own pet photo" on storage.objects;

revoke execute on function public.set_resource_covered(uuid[], text, boolean) from anon, authenticated;
revoke execute on function public.set_report_status(uuid[], text) from anon, authenticated;
revoke execute on function public.assign_offer(uuid, uuid) from anon, authenticated;
revoke execute on function public.set_offer_finished(uuid, boolean) from anon, authenticated;
revoke execute on function public.confirm_center(text) from anon, authenticated;
revoke execute on function public.pet_contact(uuid) from anon, authenticated;

commit;
