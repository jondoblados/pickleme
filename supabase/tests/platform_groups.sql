-- Multiple groups, phase 7 tests: list_platform_groups for the platform console. Run after migration
-- 20261211000024 in the same database. Always rolls back.
do $$
declare admin uuid := gen_random_uuid(); player uuid := gen_random_uuid(); pa uuid := gen_random_uuid();
  grp uuid; grp_b uuid; grp_c uuid; r jsonb; ra jsonb; rb jsonb; rc jsonb; log text := ''; i int; n int; t text; before int;
begin
  insert into auth.users (id,email,aud,role,email_confirmed_at) values
    (admin,'pg-a@test.local','authenticated','authenticated',now()),(player,'pg-p@test.local','authenticated','authenticated',now()),
    (pa,'pg-pa@test.local','authenticated','authenticated',now());
  insert into public.profiles (user_id,display_name) values (admin,'PG Admin'),(player,'PG Player'),(pa,'PG Platform')
    on conflict (user_id) do update set display_name=excluded.display_name;
  insert into private.platform_admins (user_id) values (pa);
  insert into public.groups (name,timezone) values ('PG Alpha','Asia/Singapore') returning id into grp;
  insert into public.groups (name,timezone) values ('PG Bravo','Asia/Manila') returning id into grp_b;
  insert into public.groups (name,timezone) values ('PG Charlie','Asia/Singapore') returning id into grp_c;
  insert into public.group_members (group_id,user_id,role) values (grp,admin,'admin'),(grp,player,'player'),(grp,pa,'organiser'),
    (grp_b,player,'admin');
  insert into private.bootstrap_admins (email,group_id) values ('pending-pg@test.local',grp_c);
  insert into public.games(group_id,title,starts_at,ends_at,capacity,status) values
    (grp,'Next week',now()+interval '7 days',now()+interval '7 days 2 hours',12,'open'),
    (grp,'Closed but ahead',now()+interval '8 days',now()+interval '8 days 2 hours',12,'closed'),
    (grp,'Cancelled',now()+interval '9 days',now()+interval '9 days 2 hours',12,'cancelled'),
    (grp,'Last week',now()-interval '7 days',now()-interval '7 days' + interval '2 hours',12,'open');
  insert into public.audit_events (group_id,action,created_at) values (grp_b,'game_created',now()-interval '3 days');
  insert into public.audit_events (group_id,action,actor_id,created_at) values (grp_b,'platform_log_viewed',pa,now());

  -- Who can call it.
  perform set_config('request.jwt.claims', json_build_object('sub',admin,'role','authenticated')::text, true);
  begin perform public.list_platform_groups(); log := log || E'P1 group admin blocked: false\n';
  exception when others then log := log || format(E'P1 group admin without the platform role is refused: %s\n', sqlerrm='forbidden'); end;
  perform set_config('request.jwt.claims', json_build_object('sub',player,'role','authenticated')::text, true);
  begin perform public.list_platform_groups(); log := log || E'P2 player blocked: false\n';
  exception when others then log := log || format(E'P2 player is refused: %s\n', sqlerrm='forbidden'); end;
  perform set_config('request.jwt.claims', '', true);
  begin perform public.list_platform_groups(); log := log || E'P3 signed-out blocked: false\n';
  exception when others then log := log || format(E'P3 signed-out is refused: %s\n', sqlerrm='not_signed_in'); end;
  log := log || format(E'P4 anon cannot call it, signed-in users can: %s\n',
    not has_function_privilege('anon','public.list_platform_groups()','execute')
    and has_function_privilege('authenticated','public.list_platform_groups()','execute'));

  -- Platform admin.
  perform set_config('request.jwt.claims', json_build_object('sub',pa,'role','authenticated')::text, true);
  select count(*) into before from public.audit_events;
  r := public.list_platform_groups();
  select e into ra from jsonb_array_elements(r) e where e->>'id'=grp::text;
  select e into rb from jsonb_array_elements(r) e where e->>'id'=grp_b::text;
  select e into rc from jsonb_array_elements(r) e where e->>'id'=grp_c::text;
  log := log || format(E'P5 lists every group, including ones the platform admin is not in: %s\n',
    jsonb_array_length(r)=(select count(*) from public.groups) and ra is not null and rb is not null and rc is not null);
  log := log || format(E'P6 sorted by name: %s\n',
    (select bool_and(a <= b) from (select lower(e->>'name') a, lead(lower(e->>'name')) over (order by o) b
       from jsonb_array_elements(r) with ordinality x(e,o)) s where b is not null));
  log := log || format(E'P7 member counts: %s\n', (ra->>'member_count')::int=3 and (rb->>'member_count')::int=1 and (rc->>'member_count')::int=0);
  log := log || format(E'P8 admin names: %s\n', ra->'admins'='["PG Admin"]'::jsonb and rb->'admins'='["PG Player"]'::jsonb and rc->'admins'='[]'::jsonb);
  log := log || format(E'P9 pending first admin flagged: %s\n', (rc->>'admin_pending')::bool and not (ra->>'admin_pending')::bool);
  log := log || format(E'P10 upcoming games skip cancelled and past games: %s\n', (ra->>'upcoming_games')::int=2 and (rb->>'upcoming_games')::int=0);
  log := log || format(E'P11 last activity ignores platform admin visits: %s\n',
    (rb->>'last_activity_at')::timestamptz < now()-interval '2 days' and rc->'last_activity_at'='null'::jsonb);
  log := log || format(E'P12 caller''s own role, null when not a member: %s\n',
    ra->>'my_role'='organiser' and rb->'my_role'='null'::jsonb and rc->'my_role'='null'::jsonb);
  log := log || format(E'P13 timezone and created date included: %s\n', rb->>'timezone'='Asia/Manila' and ra ? 'created_at');
  log := log || format(E'P14 no emails in the result (pending admin, members): %s\n', position('@' in (ra::text||rb::text||rc::text))=0);
  log := log || format(E'P15 only the expected fields: %s\n',
    (select array_agg(k order by k) from jsonb_object_keys(ra) k) =
    array['admin_pending','admins','created_at','id','last_activity_at','member_count','my_role','name','timezone','upcoming_games']);
  select count(*) into n from public.audit_events;
  log := log || format(E'P16 listing groups writes nothing to any log: %s\n', n=before);
  log := log || format(E'P17 security definer, stable, empty search_path: %s\n',
    (select prosecdef and provolatile='s' and proconfig=array['search_path=""'] from pg_proc
     where proname='list_platform_groups' and pronamespace='public'::regnamespace));

  -- Removing the platform role takes effect straight away.
  delete from private.platform_admins where user_id=pa;
  begin perform public.list_platform_groups(); log := log || E'P18 revoked blocked: false\n';
  exception when others then log := log || format(E'P18 a former platform admin is refused: %s\n', sqlerrm='forbidden'); end;

  select count(*) filter (where l ~ ': (t|true)$'), count(*) filter (where l <> '' and l !~ ': (t|true)$'),
         coalesce(string_agg(l, ' | ') filter (where l <> '' and l !~ ': (t|true)$'), 'none')
    into i, n, t from unnest(string_to_array(log, E'\n')) l;
  raise exception 'RESULTS passed=% failed=% failing=[%]%', i, n, t, E'\n' || log;
end $$;
