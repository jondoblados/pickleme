-- FR-001 phase 2 tests (create_group). Run after migrations 20261210000020 and 20261210000021. Always rolls back.
do $$
declare pa uuid := gen_random_uuid(); ga uuid := gen_random_uuid(); ply uuid := gen_random_uuid();
  ex uuid := gen_random_uuid(); nu uuid := gen_random_uuid();
  grp uuid; g1 uuid; g2 uuid; g3 uuid; g4 uuid; r jsonb; log text := ''; i int; n int; t text;
  ngroups int;
begin
  insert into auth.users (id,email,aud,role,email_confirmed_at) values
    (pa,'cg-p@test.local','authenticated','authenticated',now()),(ga,'cg-g@test.local','authenticated','authenticated',now()),
    (ply,'cg-x@test.local','authenticated','authenticated',now()),(ex,'cg-existing@test.local','authenticated','authenticated',now());
  insert into public.groups (name,timezone) values ('CG Existing','Asia/Singapore') returning id into grp;
  insert into public.group_members (group_id,user_id,role) values (grp,ga,'admin'),(grp,ply,'player');
  insert into private.platform_admins (user_id, granted_by) values (pa, pa);
  select count(*) into ngroups from public.groups;

  -- C1-C4: only platform admins can create groups.
  perform set_config('request.jwt.claims', json_build_object('sub',ga,'role','authenticated')::text, true);
  begin perform public.create_group('CG Hack'); log := log || E'C1 group admin blocked: false\n';
  exception when others then log := log || format(E'C1 group admin cannot create a group: %s\n', sqlerrm='forbidden'); end;
  perform set_config('request.jwt.claims', json_build_object('sub',ply,'role','authenticated')::text, true);
  begin perform public.create_group('CG Hack'); log := log || E'C2 player blocked: false\n';
  exception when others then log := log || format(E'C2 player cannot create a group: %s\n', sqlerrm='forbidden'); end;
  perform set_config('request.jwt.claims', '', true);
  begin perform public.create_group('CG Hack'); log := log || E'C3 signed-out blocked: false\n';
  exception when others then log := log || format(E'C3 signed-out caller cannot create a group: %s\n', sqlerrm='not_signed_in'); end;
  log := log || format(E'C4 no group created by blocked calls: %s\n', (select count(*) from public.groups)=ngroups);

  perform set_config('request.jwt.claims', json_build_object('sub',pa,'role','authenticated')::text, true);
  -- C5-C12: validation.
  begin perform public.create_group('   '); log := log || E'C5 blank: false\n';
  exception when others then log := log || format(E'C5 blank name rejected: %s\n', sqlerrm='invalid_group_name'); end;
  begin perform public.create_group(repeat('x',81)); log := log || E'C6 81: false\n';
  exception when others then log := log || format(E'C6 name over 80 characters rejected: %s\n', sqlerrm='invalid_group_name'); end;
  begin perform public.create_group('  cg   EXISTING '); log := log || E'C7 dup: false\n';
  exception when others then log := log || format(E'C7 duplicate name (case and spaces ignored) rejected: %s\n', sqlerrm='group_name_taken'); end;
  begin perform public.create_group('CG TZ','Mars/Olympus'); log := log || E'C8 tz: false\n';
  exception when others then log := log || format(E'C8 unknown timezone rejected: %s\n', sqlerrm='invalid_timezone'); end;
  begin perform public.create_group('CG TZ','posix/Asia/Singapore'); log := log || E'C9 posix: false\n';
  exception when others then log := log || format(E'C9 posix timezone alias rejected: %s\n', sqlerrm='invalid_timezone'); end;
  begin perform public.create_group('CG Cap','Asia/Singapore',0); log := log || E'C10 cap0: false\n';
  exception when others then log := log || format(E'C10 capacity 0 rejected: %s\n', sqlerrm='invalid_capacity'); end;
  begin perform public.create_group('CG Cap','Asia/Singapore',201); log := log || E'C11 cap201: false\n';
  exception when others then log := log || format(E'C11 capacity 201 rejected: %s\n', sqlerrm='invalid_capacity'); end;
  begin perform public.create_group('CG Mail','Asia/Singapore',16,'not-an-email'); log := log || E'C12 email: false\n';
  exception when others then log := log || format(E'C12 malformed admin email rejected: %s\n', sqlerrm='invalid_email'); end;
  log := log || format(E'C13 no group created by invalid calls: %s\n', (select count(*) from public.groups)=ngroups);

  -- C14-C16: no email -> the platform admin becomes admin; defaults applied; event logged.
  r := public.create_group('  CG   Self  ');
  g1 := (r->>'id')::uuid;
  log := log || format(E'C14 creates with tidied name and defaults: %s\n',
    exists(select 1 from public.groups where id=g1 and name='CG Self' and timezone='Asia/Singapore' and default_capacity=16)
    and r->>'admin_status'='self');
  log := log || format(E'C15 creator is the group admin: %s\n',
    exists(select 1 from public.group_members where group_id=g1 and user_id=pa and role='admin'));
  select count(*) into n from public.audit_events where group_id=g1 and action='group_created' and actor_id=pa and target_user_id=pa
    and details->>'admin_status'='self' and details->>'name'='CG Self' and (details->>'by_platform_admin')::boolean;
  log := log || format(E'C16 one group_created event logged: %s\n', n=1);

  -- C17-C19: email of an existing account -> assigned now; platform admin not added.
  r := public.create_group('CG Assigned','Asia/Manila',24,'  CG-Existing@Test.Local ');
  g2 := (r->>'id')::uuid;
  log := log || format(E'C17 existing account becomes admin (email case ignored): %s\n',
    r->>'admin_status'='assigned' and exists(select 1 from public.group_members where group_id=g2 and user_id=ex and role='admin'));
  log := log || format(E'C18 platform admin is not added when someone else is named: %s\n',
    not exists(select 1 from public.group_members where group_id=g2 and user_id=pa));
  log := log || format(E'C19 timezone and capacity saved: %s\n',
    exists(select 1 from public.groups where id=g2 and timezone='Asia/Manila' and default_capacity=24));

  -- C20-C24: email with no account -> pending; applied at sign-up; works for two groups.
  r := public.create_group('CG Pending A','Asia/Singapore',16,'cg-new@test.local');
  g3 := (r->>'id')::uuid;
  r := public.create_group('CG Pending B','Asia/Singapore',16,'cg-new@test.local');
  g4 := (r->>'id')::uuid;
  log := log || format(E'C20 unknown email is saved as pending for both groups: %s\n',
    r->>'admin_status'='pending' and (select count(*) from private.bootstrap_admins where email='cg-new@test.local')=2);
  select count(*) into n from public.audit_events where group_id=g3 and action='group_created'
    and details->>'masked_email'='cg•••@test.local' and target_user_id is null and position('cg-new' in details::text)=0;
  log := log || format(E'C21 log keeps only a masked email for a pending admin: %s\n', n=1);
  log := log || format(E'C22 return value masks the pending email: %s\n', r->>'pending_admin'='cg•••@test.local');
  insert into auth.users (id,email,aud,role,email_confirmed_at) values (nu,'CG-New@test.local','authenticated','authenticated',now());
  log := log || format(E'C23 signing up makes them admin of both groups: %s\n',
    (select count(*) from public.group_members where user_id=nu and role='admin' and group_id in (g3,g4))=2);
  log := log || format(E'C24 platform admin is not a member of pending groups: %s\n',
    not exists(select 1 from public.group_members where user_id=pa and group_id in (g3,g4)));

  -- C25-C26: activity log shows the event to the new group's admin only, with safe details.
  log := log || format(E'C25 sanitised details keep settings and masked email only: %s\n',
    private.activity_details('group_created', jsonb_build_object('name','N','timezone','Asia/Singapore','default_capacity',16,
      'admin_status','pending','masked_email','ab•••@x.y','by_platform_admin',true,'email','leak@x.y'))
    = jsonb_build_object('name','N','timezone','Asia/Singapore','default_capacity',16,'admin_status','pending',
      'masked_email','ab•••@x.y','by_platform_admin',true));
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub',ga,'role','authenticated')::text, true);
  select count(*) into n from public.audit_events where action='group_created' and group_id in (g1,g2,g3,g4);
  log := log || format(E'C26 admin of another group cannot see the new groups'' events: %s\n', n=0);
  reset role;

  -- C27: anon cannot call it.
  set local role anon;
  begin perform public.create_group('CG Anon'); log := log || E'C27 anon blocked: false\n';
  exception when insufficient_privilege then log := log || E'C27 anon cannot call create_group: true\n'; end;
  reset role;

  select count(*) filter (where l ~ ': (t|true)$'), count(*) filter (where l <> '' and l !~ ': (t|true)$'),
         coalesce(string_agg(l, ' | ') filter (where l <> '' and l !~ ': (t|true)$'), 'none')
    into i, n, t from unnest(string_to_array(log, E'\n')) l;
  raise exception 'RESULTS passed=% failed=% failing=[%]%', i, n, t, E'\n' || log;
end $$;
