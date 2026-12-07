-- =====================================================================
-- DO NOT APPLY until Batch 3 (public pages moved to Drizzle) is deployed,
-- or the live site will lose access to its data.
-- (It revokes anon/authenticated access; the current site reads through
-- the anon key via PostgREST.)
-- Apply manually in the Supabase SQL editor after replacing ADMIN_EMAIL_HERE.
-- Assumes the emergency fix was applied (RLS enabled, "public read" SELECT
-- policies, write privileges revoked). Idempotent.
-- Rollback (restore public PostgREST reads):
--   grant select on public.projects, public.certifications to anon, authenticated;
--   create policy "public read" on public.projects for select to anon, authenticated using (true);
--   create policy "public read" on public.certifications for select to anon, authenticated using (true);
-- =====================================================================

alter table public.projects enable row level security;
alter table public.certifications enable row level security;

drop policy if exists "public read" on public.projects;
drop policy if exists "public read" on public.certifications;

-- All data access goes through the server-side Drizzle connection.
revoke all on table public.projects from anon, authenticated;
revoke all on table public.certifications from anon, authenticated;

-- Storage: `assets` bucket stays publicly readable.
drop policy if exists "assets public read" on storage.objects;
create policy "assets public read" on storage.objects
    for select to public
    using (bucket_id = 'assets');

-- Only the admin user may upload/replace objects in `assets`.
drop policy if exists "assets admin insert" on storage.objects;
create policy "assets admin insert" on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'assets'
        and (auth.jwt() ->> 'email') = 'ADMIN_EMAIL_HERE'
    );

drop policy if exists "assets admin update" on storage.objects;
create policy "assets admin update" on storage.objects
    for update to authenticated
    using (
        bucket_id = 'assets'
        and (auth.jwt() ->> 'email') = 'ADMIN_EMAIL_HERE'
    )
    with check (
        bucket_id = 'assets'
        and (auth.jwt() ->> 'email') = 'ADMIN_EMAIL_HERE'
    );
