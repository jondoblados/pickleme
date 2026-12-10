-- FR-013 update (multiple groups, phase 5): per-group Activity log access for group and platform admins.
--
--  * Group admins keep seeing the log of a group they administer, and nothing else (unchanged).
--  * Platform admins (FR-023) can also read any one group's log. This stays read-only: nothing here lets them
--    change group data.
--  * A platform admin who is not an admin of that group leaves a 'platform_log_viewed' entry in that group's log, so the
--    group's own admins can see the oversight. Opening the log, changing filters and paging within 30 minutes count as
--    one view, so the log is not flooded. Platform admins who are also admins of the group are acting as group admins and
--    are not recorded.
--  * list_activity_log and activity_filter_options change from STABLE to VOLATILE because they may now write that entry.
--    Their arguments and results are unchanged.

create or replace function private.require_log_access(p_group_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_uid();
begin
  if private.has_role(p_group_id, array['admin']::public.member_role[]) then return; end if;
  if not private.is_platform_admin() or not exists (select 1 from public.groups where id = p_group_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- One entry per platform admin and group per 30 minutes. The lock stops parallel calls (list + filter options)
  -- from both writing an entry.
  perform pg_catalog.pg_advisory_xact_lock(hashtext('pickleme.log_view:' || p_group_id::text || ':' || me::text));
  if not exists (select 1 from public.audit_events where group_id = p_group_id and action = 'platform_log_viewed'
                   and actor_id = me and created_at > statement_timestamp() - interval '30 minutes') then
    perform private.audit(p_group_id, null, 'platform_log_viewed', null, '{"by_platform_admin":true}'::jsonb);
  end if;
end $$;
revoke all on function private.require_log_access(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.list_activity_log(p_group_id uuid, p_from date, p_to date, p_game_id uuid DEFAULT NULL::uuid, p_person_id uuid DEFAULT NULL::uuid, p_action text DEFAULT NULL::text, p_before_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_before_id bigint DEFAULT NULL::bigint, p_limit integer DEFAULT 50, p_as_of timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare tz text; start_at timestamptz; end_at timestamptz; as_of_at timestamptz;
  result_rows jsonb; page_rows jsonb; next_cursor jsonb;
begin
  -- Group admins of this group, or platform admins (recorded as platform_log_viewed).
  perform private.require_log_access(p_group_id);
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>365
    or p_limit is null or p_limit not between 1 and 100
    or ((p_before_at is null)<>(p_before_id is null)) then
    raise exception 'invalid_activity_filters' using errcode='22023';
  end if;
  select timezone into tz from public.groups where id=p_group_id;
  start_at:=p_from::timestamp at time zone tz;
  end_at:=(p_to+1)::timestamp at time zone tz;
  as_of_at:=least(coalesce(p_as_of,statement_timestamp()),statement_timestamp());
  select coalesce(jsonb_agg(x.item order by x.created_at desc,x.id desc),'[]'::jsonb) into result_rows
  from (
    select a.id,a.created_at,jsonb_build_object('id',a.id::text,'created_at',a.created_at,
      'action',a.action,'actor_id',a.event_context->>'actor_ref','actor_name',a.event_context->>'actor_name',
      'actor_kind',case when a.event_context->>'actor_ref' is null then 'system'
        when a.event_context->>'actor_ref'=a.event_context->>'target_ref' then 'self' else 'member' end,
      'actor_name_origin',a.event_context->>'actor_name_origin',
      'target_user_id',a.event_context->>'target_ref','target_name',a.event_context->>'target_name',
      'target_name_origin',a.event_context->>'target_name_origin',
      'triggered_by_name',a.event_context->>'triggered_by_name',
      'actor_avatar_path',ap.avatar_path,'target_avatar_path',tp.avatar_path,
      'game_id',a.event_context->>'game_ref','game_title',a.event_context->>'game_title',
      'game_starts_at',a.event_context->>'game_starts_at','context_origin',a.event_context->>'origin',
      'details',private.activity_details(a.action,a.details)) item
    from public.audit_events a
      left join public.profiles ap on ap.user_id=a.actor_id
      left join public.profiles tp on tp.user_id=a.target_user_id
    where a.group_id=p_group_id
      and a.created_at>=start_at and a.created_at<end_at and a.created_at<=as_of_at
      and (p_game_id is null or a.event_context->>'game_ref'=p_game_id::text)
      and (p_person_id is null or a.event_context->>'actor_ref'=p_person_id::text or a.event_context->>'target_ref'=p_person_id::text)
      and (p_action is null or a.action=p_action)
      and (p_before_at is null or (a.created_at,a.id)<(p_before_at,p_before_id))
    order by a.created_at desc,a.id desc limit p_limit+1
  ) x;
  if jsonb_array_length(result_rows)>p_limit then
    next_cursor:=jsonb_build_object('at',result_rows->(p_limit-1)->'created_at','id',result_rows->(p_limit-1)->'id');
  end if;
  select coalesce(jsonb_agg(e.value order by e.ord),'[]'::jsonb) into page_rows
    from jsonb_array_elements(result_rows) with ordinality e(value,ord) where e.ord<=p_limit;
  return jsonb_build_object('rows',page_rows,'next_cursor',next_cursor,'as_of',as_of_at,'timezone',tz);
end $function$;

CREATE OR REPLACE FUNCTION public.activity_filter_options(p_group_id uuid, p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare tz text; starts timestamptz; ends timestamptz; games_json jsonb; people_json jsonb;
begin
  -- Group admins of this group, or platform admins (recorded as platform_log_viewed).
  perform private.require_log_access(p_group_id);
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>365 then
    raise exception 'invalid_activity_filters' using errcode='22023';
  end if;
  select timezone into tz from public.groups where id=p_group_id;
  starts:=p_from::timestamp at time zone tz;ends:=(p_to+1)::timestamp at time zone tz;
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'name',x.name) order by lower(x.name),x.id),'[]'::jsonb)
  into games_json from (
    select distinct on (a.event_context->>'game_ref') a.event_context->>'game_ref' id,
      coalesce(a.event_context->>'game_title','Unknown game') name
    from public.audit_events a where a.group_id=p_group_id and a.created_at>=starts and a.created_at<ends
      and a.event_context->>'game_ref' is not null
    order by a.event_context->>'game_ref',a.created_at desc,a.id desc
  ) x;
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'name',x.name) order by lower(x.name),x.id),'[]'::jsonb)
  into people_json from (
    select distinct on (u.ref) u.ref id,coalesce(u.name,'Unknown person') name
    from public.audit_events a cross join lateral (
      values (a.event_context->>'actor_ref',a.event_context->>'actor_name'),
             (a.event_context->>'target_ref',a.event_context->>'target_name')
    ) u(ref,name)
    where a.group_id=p_group_id and a.created_at>=starts and a.created_at<ends and u.ref is not null
    order by u.ref,a.created_at desc,a.id desc
  ) x;
  return jsonb_build_object('games',games_json,'people',people_json);
end $function$;

-- Grants are kept by create or replace; restated for clarity.
revoke all on function public.list_activity_log(uuid,date,date,uuid,uuid,text,timestamptz,bigint,integer,timestamptz) from public, anon;
grant execute on function public.list_activity_log(uuid,date,date,uuid,uuid,text,timestamptz,bigint,integer,timestamptz) to authenticated;
revoke all on function public.activity_filter_options(uuid,date,date) from public, anon;
grant execute on function public.activity_filter_options(uuid,date,date) to authenticated;
