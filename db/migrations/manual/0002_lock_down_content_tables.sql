-- =====================================================================
-- Apply AFTER migration 0002_add_portfolio_content_tables.sql.
-- Mirrors 0001_lock_down_public_access.sql: RLS on, no policies, and no
-- anon/authenticated privileges. All access goes through the server-side
-- Drizzle connection (DATABASE_URL), which bypasses RLS. Idempotent.
--
-- Storage: the existing "assets public read" / "assets admin insert|update"
-- policies in 0001 filter on bucket_id = 'assets' only, so they already cover
-- a `resumes/` folder. No Storage policy change is needed.
-- RISK: if the `assets` bucket has an "Allowed MIME types" restriction
-- (Dashboard > Storage > assets > Edit bucket) it must include
-- application/pdf, and the file size limit must fit the PDFs, or PDF uploads
-- will be rejected. This cannot be checked from the repo.
-- Rollback: alter table public.<t> disable row level security; (and re-grant
-- to anon/authenticated if public PostgREST access is wanted).
-- =====================================================================

alter table public.resumes enable row level security;
alter table public.skills enable row level security;
alter table public.expertise enable row level security;
alter table public.profile enable row level security;
alter table public.work_experiences enable row level security;

revoke all on table public.resumes from anon, authenticated;
revoke all on table public.skills from anon, authenticated;
revoke all on table public.expertise from anon, authenticated;
revoke all on table public.profile from anon, authenticated;
revoke all on table public.work_experiences from anon, authenticated;
