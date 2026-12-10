-- FR-023 phase 1 tests. Run after migration 20261210000020 in the same script. Always rolls back.
do $$
declare pa uuid := gen_random_uuid(); ga uuid := gen_random_uuid(); ply uuid := gen_random_uuid();
  grp uuid; b boolean; log text := ''; i int; n int; t text;
begin
  insert into auth.users (id,email,aud,role,email_confirmed_at) values
    (pa,'pa-p@test.local','authenticated','authenticated',now()),(ga,'pa-g@test.local','authenticated','authenticated',now()),
    (ply,'pa-x@test.local','authenticated','authenticated',now());
  insert into public.groups (name,timezone) values ('PA Group','Asia/Singapore') returning id into grp;
  insert into public.group_members (group_id,user_id,role) values (grp,ga,'admin'),(grp,ply,'player');
  insert into private.platform_admins (user_id, granted_by) values (pa, pa);

  -- P1-P4: the check answers for the signed-in user only.
  perform set_config('request.jwt.claims', json_build_object('sub',pa,'role','authenticated')::text, true);
  log := log || format(E'P1 platform admin is recognised: %s\n', private.is_platform_admin() and public.am_i_platform_admin());
  perform set_config('request.jwt.claims', json_build_object('sub',ga,'role','authenticated')::text, true);
  log := log || format(E'P2 group admin is not a platform admin: %s\n', not private.is_platform_admin() and not public.am_i_platform_admin());
  perform set_config('request.jwt.claims', json_build_object('sub',ply,'role','authenticated')::text, true);
  log := log || format(E'P3 player is not a platform admin: %s\n', not public.am_i_platform_admin());
  perform set_config('request.jwt.claims', '', true);
  log := log || format(E'P4 signed-out caller is not a platform admin: %s\n', not private.is_platform_admin());

  -- P5-P8: no direct table access for authenticated, including platform admins.
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub',pa,'role','authenticated')::text, true);
  begin select count(*) into n from private.platform_admins; log := log || E'P5 platform admin direct read denied: false\n';
  exception when insufficient_privilege then log := log || E'P5 platform admin direct read denied: true\n'; end;
  perform set_config('request.jwt.claims', json_build_object('sub',ply,'role','authenticated')::text, true);
  begin select count(*) into n from private.platform_admins; log := log || E'P6 player direct read denied: false\n';
  exception when insufficient_privilege then log := log || E'P6 player direct read denied: true\n'; end;
  begin insert into private.platform_admins (user_id) values (ply); log := log || E'P7 self-grant denied: false\n';
  exception when insufficient_privilege then log := log || E'P7 player cannot grant themselves platform admin: true\n'; end;
  begin delete from private.platform_admins where user_id = pa; log := log || E'P8 delete denied: false\n';
  exception when insufficient_privilege then log := log || E'P8 player cannot remove a platform admin: true\n'; end;
  reset role;

  -- P9-P10: anon has no access to the table or the functions.
  set local role anon;
  begin select count(*) into n from private.platform_admins; log := log || E'P9 anon direct read denied: false\n';
  exception when insufficient_privilege then log := log || E'P9 anon direct read denied: true\n'; end;
  begin b := public.am_i_platform_admin(); log := log || E'P10 anon cannot call am_i_platform_admin: false\n';
  exception when insufficient_privilege then log := log || E'P10 anon cannot call am_i_platform_admin: true\n'; end;
  reset role;

  -- P11-P12: table settings and function definitions.
  select c.relrowsecurity into b from pg_class c join pg_namespace s on s.oid=c.relnamespace
    where s.nspname='private' and c.relname='platform_admins';
  log := log || format(E'P11 RLS enabled on private.platform_admins: %s\n', b);
  select count(*) into n from pg_proc p join pg_namespace s on s.oid=p.pronamespace
    where (s.nspname,p.proname) in (('private','is_platform_admin'),('public','am_i_platform_admin'))
      and p.prosecdef and p.proconfig @> array['search_path=""'];
  log := log || format(E'P12 both functions are SECURITY DEFINER with an empty search_path: %s\n', n=2);

  -- P13: deleting the user removes the platform admin row.
  delete from auth.users where id = pa;
  log := log || format(E'P13 deleting the user removes platform admin: %s\n', not exists(select 1 from private.platform_admins where user_id=pa));

  select count(*) filter (where l ~ ': (t|true)$'), count(*) filter (where l <> '' and l !~ ': (t|true)$'),
         coalesce(string_agg(l, ' | ') filter (where l <> '' and l !~ ': (t|true)$'), 'none')
    into i, n, t from unnest(string_to_array(log, E'\n')) l;
  raise exception 'RESULTS passed=% failed=% failing=[%]%', i, n, t, E'\n' || log;
end $$;
