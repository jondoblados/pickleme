-- FR-023 rollout step: add the first platform admin. Run ONLY after migration
-- 20261210000020_platform_admin_role.sql is applied. Run as the database owner (SQL editor).
--
-- Applied to production on 2026-12-10 for jon.doblados@gmail.com
-- (user a7b8f6ff-bf14-442a-b095-50f0678a4723, self-granted as the first platform admin).
-- Safe to re-run: an existing row is left unchanged.

insert into private.platform_admins (user_id, granted_by)
select u.id, u.id from auth.users u
where lower(u.email) = 'jon.doblados@gmail.com' and u.email_confirmed_at is not null
on conflict (user_id) do nothing;

-- Check (expect one row):
--   select pa.user_id, u.email, pa.granted_at
--     from private.platform_admins pa join auth.users u on u.id = pa.user_id;
--
-- Rollback (removes platform admin rights; group admin roles are unaffected):
--   delete from private.platform_admins
--    where user_id = (select id from auth.users where lower(email) = 'jon.doblados@gmail.com');
