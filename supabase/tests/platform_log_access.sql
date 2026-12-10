-- FR-013 phase 5 tests: per-group Activity log access for group and platform admins. Run after migration
-- 20261210000023 in the same database. Always rolls back.
do $$
declare admin uuid := gen_random_uuid(); org uuid := gen_random_uuid(); player uuid := gen_random_uuid();
  x_admin uuid := gen_random_uuid(); pa uuid := gen_random_uuid(); pa2 uuid := gen_random_uuid();
  grp uuid; grp_b uuid; grp_c uuid; r jsonb; log text := ''; i int; n int; t text;
  d_from date := current_date - 7; d_to date := current_date + 1;
begin
  insert into auth.users (id,email,aud,role,email_confirmed_at) values
    (admin,'pl-a@test.local','authenticated','authenticated',now()),(org,'pl-o@test.local','authenticated','authenticated',now()),
    (player,'pl-p@test.local','authenticated','authenticated',now()),(x_admin,'pl-x@test.local','authenticated','authenticated',now()),
    (pa,'pl-pa@test.local','authenticated','authenticated',now()),(pa2,'pl-pa2@test.local','authenticated','authenticated',now());
  insert into public.profiles (user_id,display_name) values (admin,'PL Admin'),(pa,'PL Platform'),(pa2,'PL Platform Two')
    on conflict (user_id) do update set display_name=excluded.display_name;
  insert into private.platform_admins (user_id) values (pa),(pa2);
  insert into public.groups (name,timezone) values ('PL Group','Asia/Singapore') returning id into grp;
  insert into public.groups (name,timezone) values ('PL Other','Asia/Singapore') returning id into grp_b;
  insert into public.groups (name,timezone) values ('PL Third','Asia/Singapore') returning id into grp_c;
  insert into public.group_members (group_id,user_id,role) values (grp,admin,'admin'),(grp,org,'organiser'),(grp,player,'player'),
    (grp_b,x_admin,'admin'),(grp_b,pa2,'admin'),(grp_c,pa2,'player');
  perform set_config('request.jwt.claims', json_build_object('sub',admin,'role','authenticated')::text, true);
  perform public.rename_group(grp,'PL Group Renamed');

  -- Group admins: unchanged.
  r := public.list_activity_log(grp,d_from,d_to);
  select count(*) into n from public.audit_events where group_id=grp and action='platform_log_viewed';
  log := log || format(E'L1 group admin reads own log, nothing recorded: %s\n', jsonb_array_length(r->'rows')>=1 and n=0);
  r := public.activity_filter_options(grp,d_from,d_to);
  log := log || format(E'L2 group admin reads filter options: %s\n', r ? 'people');

  -- Everyone else without the platform role is still refused.
  perform set_config('request.jwt.claims', json_build_object('sub',x_admin,'role','authenticated')::text, true);
  begin perform public.list_activity_log(grp,d_from,d_to); log := log || E'L3 other group admin blocked: false\n';
  exception when others then log := log || format(E'L3 admin of another group cannot read the log: %s\n', sqlerrm='forbidden'); end;
  begin perform public.activity_filter_options(grp,d_from,d_to); log := log || E'L4 other group admin options blocked: false\n';
  exception when others then log := log || format(E'L4 admin of another group cannot read filter options: %s\n', sqlerrm='forbidden'); end;
  perform set_config('request.jwt.claims', json_build_object('sub',org,'role','authenticated')::text, true);
  begin perform public.list_activity_log(grp,d_from,d_to); log := log || E'L5 organiser blocked: false\n';
  exception when others then log := log || format(E'L5 organiser cannot read the log: %s\n', sqlerrm='forbidden'); end;
  perform set_config('request.jwt.claims', json_build_object('sub',player,'role','authenticated')::text, true);
  begin perform public.list_activity_log(grp,d_from,d_to); log := log || E'L6 player blocked: false\n';
  exception when others then log := log || format(E'L6 player cannot read the log: %s\n', sqlerrm='forbidden'); end;
  perform set_config('request.jwt.claims', '', true);
  begin perform public.list_activity_log(grp,d_from,d_to); log := log || E'L7 signed-out blocked: false\n';
  exception when others then log := log || format(E'L7 signed-out cannot read the log: %s\n', sqlerrm='not_signed_in'); end;
  select count(*) into n from public.audit_events where group_id=grp and action='platform_log_viewed';
  log := log || format(E'L8 refused calls record nothing: %s\n', n=0);

  -- Platform admin who is not in the group.
  perform set_config('request.jwt.claims', json_build_object('sub',pa,'role','authenticated')::text, true);
  r := public.list_activity_log(grp,d_from,d_to);
  select count(*) into n from public.audit_events where group_id=grp and action='platform_log_viewed' and actor_id=pa;
  log := log || format(E'L9 platform admin reads any group''s log and the view is recorded once: %s\n',
    n=1 and exists(select 1 from jsonb_array_elements(r->'rows') e where e->>'action'='group_renamed'));
  perform public.activity_filter_options(grp,d_from,d_to);
  perform public.list_activity_log(grp,d_from,d_to,null,null,'group_renamed');
  select count(*) into n from public.audit_events where group_id=grp and action='platform_log_viewed';
  log := log || format(E'L10 filters and paging within 30 minutes add no extra entries: %s\n', n=1);
  update public.audit_events set created_at=created_at - interval '31 minutes' where group_id=grp and action='platform_log_viewed';
  perform public.list_activity_log(grp,d_from,d_to);
  select count(*) into n from public.audit_events where group_id=grp and action='platform_log_viewed';
  log := log || format(E'L11 a view after 30 minutes is recorded again: %s\n', n=2);
  select count(*) into n from public.audit_events where group_id=grp_b and action='platform_log_viewed';
  log := log || format(E'L12 other groups get no entry: %s\n', n=0);
  begin perform public.list_activity_log(gen_random_uuid(),d_from,d_to); log := log || E'L13 unknown group blocked: false\n';
  exception when others then log := log || format(E'L13 unknown group is refused: %s\n', sqlerrm='forbidden'); end;

  -- Read-only: the platform role still cannot change the group.
  begin perform public.rename_group(grp,'Platform rename'); log := log || E'L14 rename blocked: false\n';
  exception when others then log := log || format(E'L14 platform admin still cannot rename the group: %s\n', sqlerrm='forbidden'); end;
  begin perform public.set_member_role(grp,player,'organiser'); log := log || E'L15 role change blocked: false\n';
  exception when others then log := log || format(E'L15 platform admin still cannot change roles: %s\n', sqlerrm='forbidden'); end;

  -- Group admins see the entry, with the platform admin's name.
  perform set_config('request.jwt.claims', json_build_object('sub',admin,'role','authenticated')::text, true);
  r := public.list_activity_log(grp,d_from,d_to,null,null,'platform_log_viewed');
  select count(*) into n from public.audit_events where group_id=grp and action='platform_log_viewed';
  log := log || format(E'L16 group admins see the views with the platform admin''s name, without recording more: %s\n',
    jsonb_array_length(r->'rows')=2 and r->'rows'->0->>'actor_name'='PL Platform' and n=2);

  -- Platform admin who is also the group's admin acts as a group admin; as a player they are recorded.
  perform set_config('request.jwt.claims', json_build_object('sub',pa2,'role','authenticated')::text, true);
  perform public.list_activity_log(grp_b,d_from,d_to);
  select count(*) into n from public.audit_events where group_id=grp_b and action='platform_log_viewed';
  log := log || format(E'L17 platform admin who administers the group is not recorded: %s\n', n=0);
  perform public.activity_filter_options(grp_c,d_from,d_to);
  select count(*) into n from public.audit_events where group_id=grp_c and action='platform_log_viewed' and actor_id=pa2;
  log := log || format(E'L18 platform admin who is only a player is recorded (filter options alone count): %s\n', n=1);

  -- Plumbing.
  log := log || format(E'L19 the access helper is not callable by signed-in users: %s\n',
    not has_function_privilege('authenticated','private.require_log_access(uuid)','execute'));
  log := log || format(E'L20 both log functions are volatile: %s\n',
    (select bool_and(provolatile='v') from pg_proc where proname in ('list_activity_log','activity_filter_options') and pronamespace='public'::regnamespace));
  log := log || format(E'L21 anon still cannot call the log functions: %s\n',
    not has_function_privilege('anon','public.list_activity_log(uuid,date,date,uuid,uuid,text,timestamptz,bigint,integer,timestamptz)','execute')
    and not has_function_privilege('anon','public.activity_filter_options(uuid,date,date)','execute'));

  select count(*) filter (where l ~ ': (t|true)$'), count(*) filter (where l <> '' and l !~ ': (t|true)$'),
         coalesce(string_agg(l, ' | ') filter (where l <> '' and l !~ ': (t|true)$'), 'none')
    into i, n, t from unnest(string_to_array(log, E'\n')) l;
  raise exception 'RESULTS passed=% failed=% failing=[%]%', i, n, t, E'\n' || log;
end $$;
