-- FR-023 phase 1: platform admin role (multiple groups, phase 1 of 7).
--
-- Design (see feature-requests.md, FR-023):
--  * A platform admin oversees all groups. This is separate from group membership: group_members.role
--    ('admin', 'organiser', 'player') stays scoped to one group, so the flag lives in its own table.
--  * private.platform_admins is never readable or writable by anon or authenticated. RLS is on with no
--    policies, and all direct privileges are revoked. Rows are added only by the owner (SQL editor or
--    a rollout script); see supabase/rollout/fr023_seed_platform_admin.sql.
--  * private.is_platform_admin() is the check later phases use (create_group, activity log access).
--  * public.am_i_platform_admin() lets the app ask about the signed-in user only. It takes no
--    arguments, so nobody can test whether another user is a platform admin.
--  * Nothing else changes in this migration; no existing data or permissions are touched.
--
-- Applied to production on 2026-12-10 (Supabase migration version 20261210141219, name platform_admin_role).

create table if not exists private.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id) on delete set null
);
alter table private.platform_admins enable row level security;
revoke all on private.platform_admins from anon, authenticated;

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.platform_admins where user_id = auth.uid());
$$;
revoke all on function private.is_platform_admin() from public, anon;
grant execute on function private.is_platform_admin() to authenticated;

create or replace function public.am_i_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin();
$$;
revoke all on function public.am_i_platform_admin() from public, anon;
grant execute on function public.am_i_platform_admin() to authenticated;
