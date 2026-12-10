-- Multiple groups, phase 7 (FR-023): the platform console lists every group for platform admins.
--
-- Design (see feature-requests.md, FR-023):
--  * public.list_platform_groups() is the only new entry point. Only platform admins can call it; everyone
--    else gets 'forbidden'. It is read-only and takes no arguments.
--  * It returns oversight metadata only, one row per group: name, timezone, created date, member count,
--    admin display names, whether a first admin is still pending sign-up, upcoming game count, when the
--    group's log last had activity, and the caller's own role in the group (null when not a member).
--  * No emails, rosters, games or log entries are returned. Reading a group's Activity log still goes
--    through list_activity_log, which records the visit as 'platform_log_viewed' (phase 5).
--  * Last activity ignores 'platform_log_viewed' entries, so platform admin visits don't look like group activity.

create or replace function public.list_platform_groups()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare me uuid := private.require_uid();
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', g.id,
        'name', g.name,
        'timezone', g.timezone,
        'created_at', g.created_at,
        'member_count', (select count(*) from public.group_members m where m.group_id = g.id),
        'admins', coalesce((select jsonb_agg(coalesce(p.display_name, 'New member') order by p.display_name nulls last, m.joined_at)
                            from public.group_members m left join public.profiles p on p.user_id = m.user_id
                            where m.group_id = g.id and m.role = 'admin'), '[]'::jsonb),
        'admin_pending', exists (select 1 from private.bootstrap_admins b where b.group_id = g.id),
        'upcoming_games', (select count(*) from public.games x
                           where x.group_id = g.id and x.status <> 'cancelled' and x.ends_at > now()),
        'last_activity_at', (select max(a.created_at) from public.audit_events a
                             where a.group_id = g.id and a.action <> 'platform_log_viewed'),
        'my_role', (select m.role from public.group_members m where m.group_id = g.id and m.user_id = me))
      order by lower(g.name), g.id)
    from public.groups g), '[]'::jsonb);
end $$;

revoke all on function public.list_platform_groups() from public, anon;
grant execute on function public.list_platform_groups() to authenticated;
