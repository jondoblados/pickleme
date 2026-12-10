-- Security tests: private tables have row-level security on, and every function that uses them still works when
-- called by the app's roles (authenticated, anon). Run after migration 20261211000025. Always rolls back.
begin;
-- The weather workers' shared-secret check, replaced for this transaction only (as in game_weather.sql).
create or replace function private.outbox_secret_ok(p_secret text) returns boolean language sql as $$ select p_secret = 'test-secret' $$;
do $$
declare adm uuid := gen_random_uuid(); pa uuid := gen_random_uuid(); pend uuid := gen_random_uuid(); late uuid := gen_random_uuid();
  grp uuid := gen_random_uuid(); game uuid; inv jsonb; r jsonb; ng jsonb; log text := ''; i int; n int; t text; ok boolean;
  tbls text[] := array['bootstrap_admins','invite_tokens','nea_areas','nea_fetches','pending_signup_dismissals','verification_resends','weather_fetches'];
begin
  -- Structure.
  log := log || format(E'R1 every private table has row-level security on: %s\n',
    not exists (select 1 from pg_class where relnamespace='private'::regnamespace and relkind='r' and not relrowsecurity));
  log := log || format(E'R2 the seven tables have no policies, so non-owners get no rows: %s\n',
    not exists (select 1 from pg_policies where schemaname='private' and tablename = any(tbls)));
  log := log || format(E'R3 RLS is not forced, so the owner-run functions keep working: %s\n',
    not exists (select 1 from pg_class where relnamespace='private'::regnamespace and relname = any(tbls) and relforcerowsecurity));
  log := log || format(E'R4 app roles have no privileges on these tables: %s\n',
    not exists (select 1 from information_schema.role_table_grants where table_schema='private' and table_name = any(tbls)
                and grantee in ('anon','authenticated','service_role','public','PUBLIC')));
  log := log || format(E'R5 every function using them is owned by the table owner: %s\n',
    not exists (select 1 from pg_proc p where p.pronamespace in ('public'::regnamespace,'private'::regnamespace)
      and p.prosrc ~ '(pending_signup_dismissals|bootstrap_admins|verification_resends|nea_fetches|invite_tokens|weather_fetches|nea_areas)'
      and p.proowner <> (select relowner from pg_class where oid='private.invite_tokens'::regclass)));

  -- Fixtures (as owner).
  insert into auth.users (id,email,aud,role,email_confirmed_at) values
    (adm,'rls-a@test.local','authenticated','authenticated',now()),(pa,'rls-pa@test.local','authenticated','authenticated',now());
  insert into public.profiles (user_id,display_name) values (adm,'RLS Admin'),(pa,'RLS Platform') on conflict (user_id) do update set display_name=excluded.display_name;
  insert into private.platform_admins (user_id) values (pa);
  insert into public.groups (id,name) values (grp,'RLS Group');
  insert into public.group_members (group_id,user_id,role) values (grp,adm,'admin');
  perform set_config('request.jwt.claims', json_build_object('sub',adm,'role','authenticated')::text, true);
  game := public.create_game(grp,'RLS game',now()+interval '2 days',now()+interval '2 days 2 hours','Court A',16,null);
  insert into auth.users (id,email,aud,role,created_at,confirmation_sent_at,raw_user_meta_data) values
    (pend,'rls-pend@test.local','authenticated','authenticated',now()-interval '1 hour',now()-interval '1 hour',jsonb_build_object('pm_pending_game',game)),
    (late,'rls-late@test.local','authenticated','authenticated',now()-interval '1 hour',now()-interval '1 hour',jsonb_build_object('pm_pending_game',game));

  -- As a signed-in group admin.
  perform set_config('role','authenticated',true);
  begin perform 1 from private.invite_tokens; log := log || E'R6 direct read blocked: false\n';
  exception when insufficient_privilege then log := log || E'R6 signed-in users still cannot read a private table directly: true\n'; end;
  begin
    inv := public.create_invite(grp, 30, 10);
    r := public.list_invites_detail(grp);
    ng := public.get_invite_link((inv->>'id')::uuid);
    log := log || format(E'R7 invites (invite_tokens): create, list and copy link work: %s\n', inv ? 'token' and jsonb_array_length(r)>=1 and ng is not null);
  exception when others then log := log || format(E'R7 invites failed: false (%s)\n', sqlerrm); end;
  begin
    r := public.list_pending_signups(grp);
    perform public.claim_verification_resend(grp, pend);
    perform public.dismiss_pending_signup(grp, late);
    log := log || format(E'R8 pending sign-ups (verification_resends, pending_signup_dismissals): list, resend and dismiss work: %s\n', jsonb_array_length(r)=2);
  exception when others then log := log || format(E'R8 pending sign-ups failed: false (%s)\n', sqlerrm); end;
  begin
    log := log || format(E'R9 NEA areas (nea_areas) list as a signed-in user: %s\n', jsonb_array_length(public.list_nea_areas())>0);
  exception when others then log := log || format(E'R9 NEA areas failed: false (%s)\n', sqlerrm); end;

  -- As a platform admin.
  perform set_config('request.jwt.claims', json_build_object('sub',pa,'role','authenticated')::text, true);
  begin
    ng := public.create_group('RLS Pending Group','Asia/Singapore',12,'rls-new@test.local');
    select e into r from jsonb_array_elements(public.list_platform_groups()) e where e->>'id' = ng->>'id';
    log := log || format(E'R10 create group with a pending admin, and the console sees it (bootstrap_admins): %s\n', (r->>'admin_pending')::boolean);
  exception when others then log := log || format(E'R10 platform admin failed: false (%s)\n', sqlerrm); end;

  -- Weather workers call with the anon key and a secret.
  perform set_config('role','anon',true);
  begin
    ok := jsonb_typeof(public.claim_weather_fetches('test-secret')) = 'array' and jsonb_typeof(public.claim_nea_fetches('test-secret')) = 'array';
    log := log || format(E'R11 weather workers (weather_fetches, nea_fetches) claim as anon: %s\n', ok);
  exception when others then log := log || format(E'R11 weather workers failed: false (%s)\n', sqlerrm); end;
  reset role;

  -- Writes landed, and the sign-up trigger still applies a pending admin.
  log := log || format(E'R12 resend and dismiss rows were written: %s\n',
    exists (select 1 from private.verification_resends where user_id=pend) and exists (select 1 from private.pending_signup_dismissals where user_id=late));
  insert into auth.users (id,email,aud,role,email_confirmed_at) values (gen_random_uuid(),'rls-new@test.local','authenticated','authenticated',now());
  log := log || format(E'R13 sign-up trigger still makes the pending admin the group admin: %s\n',
    exists (select 1 from public.group_members m join auth.users u on u.id=m.user_id where u.email='rls-new@test.local'
            and m.group_id=(ng->>'id')::uuid and m.role='admin'));

  select count(*) filter (where l ~ ': (t|true)$'), count(*) filter (where l <> '' and l !~ ': (t|true)$'),
         coalesce(string_agg(l, ' | ') filter (where l <> '' and l !~ ': (t|true)$'), 'none')
    into i, n, t from unnest(string_to_array(log, E'\n')) l;
  raise exception 'RESULTS passed=% failed=% failing=[%]%', i, n, t, E'\n' || log;
end $$;
rollback;
