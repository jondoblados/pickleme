-- Integration tests for FR-022 NEA/MSS weather. Fixtures roll back.
begin;
create or replace function private.outbox_secret_ok(p_secret text) returns boolean language sql as $$ select p_secret = 'test-secret' $$;

-- Fixtures follow the data.gov.sg v2 "data" objects (shapes checked against live responses, 2026-12-01).
-- Times are relative to tomorrow (Asia/Singapore), where the test game runs 19:00-21:00.
create function pg_temp.sgt(p_day_offset int, p_time time) returns text language sql as $$
  select to_char(((now() at time zone 'Asia/Singapore')::date + p_day_offset + p_time), 'YYYY-MM-DD"T"HH24:MI:SS') || '+08:00';
$$;

create function pg_temp.two_hr(p_tampines text default 'Light Rain', p_issued time default '17:36') returns jsonb language sql as $$
  select jsonb_build_object(
    'area_metadata', (select jsonb_agg(jsonb_build_object('name', name,
        'label_location', jsonb_build_object('latitude', latitude, 'longitude', longitude))) from private.nea_areas),
    'items', jsonb_build_array(jsonb_build_object(
      'update_timestamp', pg_temp.sgt(1, p_issued), 'timestamp', pg_temp.sgt(1, '17:30'),
      'valid_period', jsonb_build_object('start', pg_temp.sgt(1, '18:00'), 'end', pg_temp.sgt(1, '20:00'),
                                         'text', '6.00 pm to 8.00 pm'),
      'forecasts', (select jsonb_agg(jsonb_build_object('area', name,
          'forecast', case when name = 'Tampines' then p_tampines else 'Cloudy' end)) from private.nea_areas))));
$$;

create function pg_temp.day24() returns jsonb language sql as $$
  select jsonb_build_object('records', jsonb_build_array(jsonb_build_object(
    'date', ((now() at time zone 'Asia/Singapore')::date + 1)::text, 'updatedTimestamp', pg_temp.sgt(1, '05:41'),
    'timestamp', pg_temp.sgt(1, '05:36'),
    'general', jsonb_build_object(
      'forecast', jsonb_build_object('code', 'TL', 'text', 'Thundery Showers'),
      'relativeHumidity', jsonb_build_object('low', 60, 'high', 95, 'unit', 'Percentage'),
      'temperature', jsonb_build_object('low', 24, 'high', 34, 'unit', 'Degrees Celsius'),
      'validPeriod', jsonb_build_object('start', pg_temp.sgt(1, '06:00'), 'end', pg_temp.sgt(2, '06:00'), 'text', '6 AM to 6 AM'),
      'wind', jsonb_build_object('direction', 'VARIABLE', 'speed', jsonb_build_object('low', 10, 'high', 20))),
    'periods', jsonb_build_array(
      jsonb_build_object('timePeriod', jsonb_build_object('start', pg_temp.sgt(1, '06:00'), 'end', pg_temp.sgt(1, '18:00'), 'text', 'day'),
        'regions', jsonb_build_object('east', jsonb_build_object('code', 'TL', 'text', 'Thundery Showers'),
          'west', jsonb_build_object('text', 'Cloudy'), 'north', jsonb_build_object('text', 'Cloudy'),
          'south', jsonb_build_object('text', 'Cloudy'), 'central', jsonb_build_object('text', 'Cloudy'))),
      jsonb_build_object('timePeriod', jsonb_build_object('start', pg_temp.sgt(1, '18:00'), 'end', pg_temp.sgt(2, '06:00'), 'text', 'night'),
        'regions', jsonb_build_object('east', jsonb_build_object('code', 'PC', 'text', 'Partly Cloudy (Night)'),
          'west', jsonb_build_object('text', 'Showers'), 'north', jsonb_build_object('text', 'Cloudy'),
          'south', jsonb_build_object('text', 'Cloudy'), 'central', jsonb_build_object('text', 'Cloudy')))))));
$$;

create function pg_temp.four_day() returns jsonb language sql as $$
  select jsonb_build_object('records', jsonb_build_array(jsonb_build_object(
    'date', ((now() at time zone 'Asia/Singapore')::date)::text, 'updatedTimestamp', pg_temp.sgt(0, '17:51'),
    'timestamp', pg_temp.sgt(0, '17:38'),
    'forecasts', (select jsonb_agg(jsonb_build_object('day', 'Day ' || d,
        'timestamp', pg_temp.sgt(d, '00:00'),
        'forecast', jsonb_build_object('code', 'TL', 'text', case d when 1 then 'Thundery Showers' else 'Cloudy' end,
                                       'summary', case d when 1 then 'Afternoon thundery showers' else 'Cloudy' end),
        'temperature', jsonb_build_object('low', 24, 'high', 33 + (d = 1)::int, 'unit', 'Degrees Celsius'),
        'relativeHumidity', jsonb_build_object('low', 55, 'high', 95, 'unit', 'Percentage'),
        'wind', jsonb_build_object('direction', 'NNE', 'speed', jsonb_build_object('low', 10, 'high', 20))) order by d)
      from generate_series(1, 4) d))));
$$;

do $$
declare adm uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); ply uuid:=gen_random_uuid(); out uuid:=gen_random_uuid();
  g1 uuid:=gen_random_uuid(); g2 uuid:=gen_random_uuid();
  tomorrow date := (now() at time zone 'Asia/Singapore')::date + 1;
  game_a uuid; game_far uuid; res jsonb; claimed jsonb; checks int := 0; id_two bigint; id_day bigint; id_four bigint;
  n int;
begin
  -- ---------- Seed data and pure helpers ----------
  if (select count(*) from private.nea_areas) <> 47 then raise exception 'area count'; end if;
  if exists (select 1 from private.nea_areas where region is null) then raise exception 'region missing'; end if;
  if (select count(distinct region) from private.nea_areas) <> 5 then raise exception 'regions'; end if;
  if (select region from private.nea_areas where name = 'Tampines') <> 'east'
     or (select region from private.nea_areas where name = 'Clementi') <> 'west'
     or (select region from private.nea_areas where name = 'Bukit Timah') <> 'central'
     or (select region from private.nea_areas where name = 'Marine Parade') <> 'east'
     or (select region from private.nea_areas where name = 'Bukit Panjang') <> 'west'
     or (select region from private.nea_areas where name = 'City') <> 'south'
     or (select region from private.nea_areas where name = 'Woodlands') <> 'north' then
    raise exception 'region mapping'; end if;
  checks := checks + 1;
  if private.nearest_nea_area(1.334835, 103.966571) <> 'Tampines' then
    raise exception 'nearest CBP1: %', private.nearest_nea_area(1.334835, 103.966571); end if;
  if private.nearest_nea_area(1.2840, 103.8510) <> 'City' then raise exception 'nearest City'; end if;
  checks := checks + 1;
  if private.nea_slot('two_hr', '2026-12-01 10:44+00') <> '2026-12-01 10:30+00'
     or private.nea_slot('twenty_four_hr', '2026-12-01 10:44+00') <> '2026-12-01 10:00+00'
     or private.nea_slot('four_day', '2026-12-01 10:44+08') <> '2026-12-01 06:00+08'
     or private.nea_slot('four_day', '2026-12-01 05:59+08') <> '2026-12-01 00:00+08' then
    raise exception 'slots'; end if;
  checks := checks + 1;

  -- Payload validation
  if not (private.nea_payload_ok('two_hr', pg_temp.two_hr()) and private.nea_payload_ok('twenty_four_hr', pg_temp.day24())
          and private.nea_payload_ok('four_day', pg_temp.four_day())) then raise exception 'valid fixtures rejected'; end if;
  if private.nea_payload_ok('two_hr', pg_temp.day24()) or private.nea_payload_ok('four_day', pg_temp.two_hr())
     or private.nea_payload_ok('two_hr', '[]'::jsonb) or private.nea_payload_ok('bogus', pg_temp.two_hr())
     or private.nea_payload_ok('two_hr', jsonb_set(pg_temp.two_hr(), '{items,0,valid_period}', '{}'))
     or private.nea_payload_ok('two_hr', jsonb_set(pg_temp.two_hr(), '{items,0,forecasts}', '[]'))
     or private.nea_payload_ok('twenty_four_hr', jsonb_set(pg_temp.day24(), '{records,0,general,temperature,low}', '"24"'))
     or private.nea_payload_ok('four_day', jsonb_set(pg_temp.four_day(), '{records,0,forecasts}', '[]')) then
    raise exception 'invalid fixture accepted'; end if;
  checks := checks + 1;

  -- ---------- Fixtures ----------
  insert into auth.users(id,email,aud,role,email_confirmed_at) values
    (adm,'adm@fr022.invalid','authenticated','authenticated',now()), (org,'org@fr022.invalid','authenticated','authenticated',now()),
    (ply,'ply@fr022.invalid','authenticated','authenticated',now()), (out,'out@fr022.invalid','authenticated','authenticated',now());
  insert into public.profiles(user_id,display_name) values (adm,'Admin'),(org,'Org'),(ply,'Player'),(out,'Outsider');
  insert into public.groups(id,name) values (g1,'G1'),(g2,'G2');
  insert into public.group_members(group_id,user_id,role) values (g1,adm,'admin'),(g1,org,'organiser'),(g1,ply,'player'),(g2,out,'admin');
  insert into public.games(group_id,title,starts_at,ends_at,location,capacity) values
    (g1,'A',(tomorrow + time '19:00') at time zone 'Asia/Singapore',(tomorrow + time '21:00') at time zone 'Asia/Singapore','CBP1 L6 Multi-purpose Courts',16)
    returning id into game_a;
  insert into public.games(group_id,title,starts_at,ends_at,location,capacity) values
    (g1,'Far',(tomorrow + 10 + time '19:00') at time zone 'Asia/Singapore',(tomorrow + 10 + time '21:00') at time zone 'Asia/Singapore','Far Court',16)
    returning id into game_far;
  if (select weather_source from public.groups where id = g1) <> 'open_meteo' then raise exception 'default source'; end if;
  checks := checks + 1;

  -- ---------- Client privileges ----------
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',json_build_object('sub',adm,'role','authenticated')::text,true);
  begin perform 1 from private.nea_fetches; raise exception 'cache readable';
  exception when insufficient_privilege then checks := checks + 1; end;
  begin perform 1 from private.nea_areas; raise exception 'areas readable';
  exception when insufficient_privilege then checks := checks + 1; end;
  begin perform public.claim_nea_fetches('test-secret'); raise exception 'authenticated can claim';
  exception when insufficient_privilege then checks := checks + 1; end;
  begin update public.groups set weather_source = 'nea' where id = g1; raise exception 'direct source update';
  exception when insufficient_privilege then checks := checks + 1; end;
  if jsonb_array_length(public.list_nea_areas()) <> 47 then raise exception 'list areas'; end if;
  checks := checks + 1;
  reset role;
  begin perform public.claim_nea_fetches('wrong'); raise exception 'wrong secret accepted';
  exception when insufficient_privilege then checks := checks + 1; end;

  -- ---------- Worker: nothing eligible yet (no venue area) ----------
  if public.claim_nea_fetches('test-secret') <> '[]'::jsonb then raise exception 'claimed with nothing eligible'; end if;
  if private.nea_eligible(now()) then raise exception 'eligible without area'; end if;
  checks := checks + 1;

  -- ---------- Venue area ----------
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',json_build_object('sub',org,'role','authenticated')::text,true);
  begin perform public.set_weather_venue_area(game_a, null, 'nearest'); raise exception 'area without venue';
  exception when others then if sqlerrm <> 'weather_venue_required' then raise; end if; checks := checks + 1; end;
  perform public.save_weather_venue(game_a, '7 Changi Business Park Crescent, Singapore 486026', 1.334835, 103.966571);
  res := public.get_game_weather(game_a);
  if res->>'source' <> 'open_meteo' or res->>'state' <> 'configured' then raise exception 'open-meteo branch: %', res; end if;
  checks := checks + 1;
  res := public.set_weather_venue_area(game_a, null, 'nearest');
  if res->>'area' <> 'Tampines' or res->>'method' <> 'nearest' then raise exception 'nearest set: %', res; end if;
  checks := checks + 1;
  begin perform public.set_weather_venue_area(game_a, 'Atlantis', 'override'); raise exception 'unknown area';
  exception when others then if sqlerrm <> 'invalid_nea_area' then raise; end if; checks := checks + 1; end;
  begin perform public.set_weather_venue_area(game_a, 'Changi', 'guess'); raise exception 'bad method';
  exception when others then if sqlerrm <> 'invalid_nea_area' then raise; end if; checks := checks + 1; end;
  begin perform public.set_weather_venue_area(game_a, 'Changi', null); raise exception 'area without method';
  exception when others then if sqlerrm <> 'invalid_nea_area' then raise; end if; checks := checks + 1; end;
  res := public.set_weather_venue_area(game_a, 'Changi', 'override');
  if res->>'area' <> 'Changi' then raise exception 'override'; end if;
  res := public.set_weather_venue_area(game_a, 'Tampines', 'boundary');
  if res->>'method' <> 'boundary' then raise exception 'boundary'; end if;
  checks := checks + 1;
  perform set_config('request.jwt.claims',json_build_object('sub',ply,'role','authenticated')::text,true);
  begin perform public.set_weather_venue_area(game_a, 'Bedok', 'override'); raise exception 'player set area';
  exception when insufficient_privilege then checks := checks + 1; end;
  reset role;
  if (select count(*) from public.audit_events where game_id = game_a and action = 'weather_area_set') <> 3 then
    raise exception 'area audit count'; end if;
  if (select details->>'previous_area' from public.audit_events where game_id = game_a and action = 'weather_area_set'
      and details->>'area' = 'Tampines' and details->>'method' = 'boundary') <> 'Changi' then raise exception 'area audit detail'; end if;
  checks := checks + 1;

  -- ---------- Source toggle ----------
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',json_build_object('sub',org,'role','authenticated')::text,true);
  begin perform public.set_weather_source(g1, 'nea'); raise exception 'organiser switched';
  exception when insufficient_privilege then checks := checks + 1; end;
  perform set_config('request.jwt.claims',json_build_object('sub',out,'role','authenticated')::text,true);
  begin perform public.set_weather_source(g1, 'nea'); raise exception 'other-group admin switched';
  exception when insufficient_privilege then checks := checks + 1; end;
  perform set_config('request.jwt.claims',json_build_object('sub',adm,'role','authenticated')::text,true);
  begin perform public.set_weather_source(g1, 'metservice'); raise exception 'bad source';
  exception when others then if sqlerrm <> 'invalid_weather_source' then raise; end if; checks := checks + 1; end;
  if public.set_weather_source(g1, 'nea') <> 'nea' then raise exception 'switch'; end if;
  perform public.set_weather_source(g1, 'nea'); -- no-op, not logged again
  reset role;
  if (select weather_source from public.groups where id = g1) <> 'nea'
     or (select count(*) from public.audit_events where group_id = g1 and action = 'weather_source_set') <> 1
     or (select details->>'previous_source' from public.audit_events where group_id = g1 and action = 'weather_source_set') <> 'open_meteo' then
    raise exception 'switch audit'; end if;
  checks := checks + 1;

  -- NEA selected, nothing fetched yet
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',json_build_object('sub',ply,'role','authenticated')::text,true);
  res := public.get_game_weather(game_a);
  if res->>'source' <> 'nea' or res->>'state' <> 'configured' or res->'forecast' <> 'null'::jsonb
     or res->'venue'->>'area' <> 'Tampines' then raise exception 'nea empty: %', res; end if;
  if res->'venue'->>'area_method' <> 'boundary' then raise exception 'area method shown'; end if;
  checks := checks + 1;
  res := public.get_game_weather(game_far);
  if res->>'source' <> 'nea' or res->>'state' <> 'not_configured' then raise exception 'far: %', res; end if;
  checks := checks + 1;
  perform set_config('request.jwt.claims',json_build_object('sub',out,'role','authenticated')::text,true);
  begin perform public.get_game_weather(game_a); raise exception 'outsider read';
  exception when insufficient_privilege then checks := checks + 1; end;
  reset role;

  -- Area cleared -> area_not_set
  update public.weather_venues set nea_area = null, nea_area_method = null where group_id = g1;
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',json_build_object('sub',ply,'role','authenticated')::text,true);
  if public.get_game_weather(game_a)->>'state' <> 'area_not_set' then raise exception 'area_not_set'; end if;
  reset role;
  update public.weather_venues set nea_area = 'Tampines', nea_area_method = 'boundary' where group_id = g1;
  checks := checks + 1;

  -- ---------- Worker: claim, complete, no double claim ----------
  claimed := public.claim_nea_fetches('test-secret');
  if jsonb_array_length(claimed) <> 3 then raise exception 'claim: %', claimed; end if;
  select (e->>'id')::bigint into id_two from jsonb_array_elements(claimed) e where e->>'feed' = 'two_hr';
  select (e->>'id')::bigint into id_day from jsonb_array_elements(claimed) e where e->>'feed' = 'twenty_four_hr';
  select (e->>'id')::bigint into id_four from jsonb_array_elements(claimed) e where e->>'feed' = 'four_day';
  if public.claim_nea_fetches('test-secret') <> '[]'::jsonb then raise exception 'double claim'; end if;
  checks := checks + 1;
  if not public.complete_nea_fetch('test-secret', id_two, pg_temp.two_hr(), null) then raise exception 'complete two'; end if;
  if not public.complete_nea_fetch('test-secret', id_day, pg_temp.day24(), null) then raise exception 'complete day'; end if;
  if not public.complete_nea_fetch('test-secret', id_four, pg_temp.four_day(), null) then raise exception 'complete four'; end if;
  if public.complete_nea_fetch('test-secret', id_two, pg_temp.two_hr(), null) then raise exception 'completed twice'; end if;
  if (select issued_at from private.nea_fetches where id = id_two) <> pg_temp.sgt(1, '17:36')::timestamptz
     or (select valid_from from private.nea_fetches where id = id_two) <> pg_temp.sgt(1, '18:00')::timestamptz
     or (select valid_to from private.nea_fetches where id = id_day) <> pg_temp.sgt(2, '06:00')::timestamptz
     or (select valid_from from private.nea_fetches where id = id_four) is not null then raise exception 'stored times'; end if;
  checks := checks + 1;

  -- ---------- Member read: NEA forecast ----------
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',json_build_object('sub',ply,'role','authenticated')::text,true);
  res := public.get_game_weather(game_a);
  if res->'forecast'->>'provider' <> 'NEA/MSS' then raise exception 'provider: %', res; end if;
  -- Two-hour 18:00-20:00 covers only 19:00-20:00 of the 19:00-21:00 game.
  if res->'forecast'->'two_hour'->>'forecast' <> 'Light Rain' or res->'forecast'->'two_hour'->>'area' <> 'Tampines'
     or (res->'forecast'->'two_hour'->>'covers_whole_game')::boolean
     or (res->'forecast'->'two_hour'->>'covers_from')::timestamptz <> (tomorrow + time '19:00') at time zone 'Asia/Singapore'
     or (res->'forecast'->'two_hour'->>'covers_to')::timestamptz <> (tomorrow + time '20:00') at time zone 'Asia/Singapore'
     or res->'forecast'->'two_hour'->>'valid_text' <> '6.00 pm to 8.00 pm' then
    raise exception 'two hour: %', res->'forecast'->'two_hour'; end if;
  checks := checks + 1;
  -- 24-hour: only the night period overlaps; east region text.
  if res->'forecast'->'twenty_four_hour'->>'region' <> 'east'
     or jsonb_array_length(res->'forecast'->'twenty_four_hour'->'periods') <> 1
     or res->'forecast'->'twenty_four_hour'->'periods'->0->>'forecast' <> 'Partly Cloudy (Night)'
     or (res->'forecast'->'twenty_four_hour'->>'temp_high')::int <> 34 then
    raise exception '24h: %', res->'forecast'->'twenty_four_hour'; end if;
  checks := checks + 1;
  -- Four-day: the game-date entry.
  if res->'forecast'->'four_day'->>'forecast' <> 'Thundery Showers' or (res->'forecast'->'four_day'->>'temp_high')::int <> 34
     or res->'forecast'->'four_day'->>'date' <> tomorrow::text then raise exception '4-day: %', res->'forecast'->'four_day'; end if;
  checks := checks + 1;
  -- Raw cache is never exposed.
  if res::text like '%area_metadata%' then raise exception 'raw payload exposed'; end if;
  checks := checks + 1;
  reset role;

  -- A two-hour window that doesn't overlap the game is not shown.
  update private.nea_fetches set valid_from = pg_temp.sgt(1, '21:00')::timestamptz, valid_to = pg_temp.sgt(1, '23:00')::timestamptz
    where id = id_two;
  perform set_config('role','authenticated',true);
  if public.get_game_weather(game_a)->'forecast'->'two_hour' <> 'null'::jsonb then raise exception 'non-overlapping shown'; end if;
  reset role;
  update private.nea_fetches set valid_from = pg_temp.sgt(1, '18:00')::timestamptz, valid_to = pg_temp.sgt(1, '20:00')::timestamptz
    where id = id_two;
  checks := checks + 1;

  -- ---------- Failed and invalid fetches never replace a good forecast ----------
  insert into private.nea_fetches (feed, slot) values ('two_hr', now() + interval '1 day') returning id into n;
  if not public.complete_nea_fetch('test-secret', n, null, 'HTTP 503') then raise exception 'complete failed'; end if;
  insert into private.nea_fetches (feed, slot) values ('two_hr', now() + interval '2 days') returning id into n;
  perform public.complete_nea_fetch('test-secret', n, jsonb_set(pg_temp.two_hr('Sunny'), '{items,0,forecasts}', '[]'), null);
  if (select count(*) from private.nea_fetches where feed = 'two_hr' and status = 'failed') <> 2
     or (select error from private.nea_fetches where id = n) <> 'invalid_payload' then raise exception 'failures recorded'; end if;
  perform set_config('role','authenticated',true);
  res := public.get_game_weather(game_a);
  if res->'forecast'->'two_hour'->>'forecast' <> 'Light Rain' or not (res->>'last_attempt_failed')::boolean then
    raise exception 'good forecast replaced: %', res; end if;
  reset role;
  checks := checks + 1;

  -- A newer good forecast wins.
  insert into private.nea_fetches (feed, slot) values ('two_hr', now() + interval '3 days') returning id into n;
  perform public.complete_nea_fetch('test-secret', n, pg_temp.two_hr('Partly Cloudy (Night)', '18:06'), null);
  perform set_config('role','authenticated',true);
  if public.get_game_weather(game_a)->'forecast'->'two_hour'->>'forecast' <> 'Partly Cloudy (Night)' then raise exception 'newer'; end if;
  reset role;
  checks := checks + 1;
  delete from private.nea_fetches where slot > now() + interval '12 hours';

  -- ---------- Abandoned claim: retried once after 5 minutes ----------
  update private.nea_fetches set status = 'claimed', payload = null, completed_at = null, claimed_at = now() - interval '6 minutes'
    where id = id_two;
  claimed := public.claim_nea_fetches('test-secret');
  if jsonb_array_length(claimed) <> 1 or (claimed->0->>'id')::bigint <> id_two then raise exception 'reclaim: %', claimed; end if;
  update private.nea_fetches set claimed_at = now() - interval '6 minutes' where id = id_two;
  if public.claim_nea_fetches('test-secret') <> '[]'::jsonb then raise exception 'reclaimed twice'; end if;
  checks := checks + 1;

  -- ---------- Switching back to Open-Meteo ----------
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',json_build_object('sub',adm,'role','authenticated')::text,true);
  perform public.set_weather_source(g1, 'open_meteo');
  res := public.get_game_weather(game_a);
  if res->>'source' <> 'open_meteo' or res->'forecast' ? 'two_hour' then raise exception 'back to open-meteo: %', res; end if;
  reset role;
  checks := checks + 1;

  -- Old cache rows are pruned on claim.
  insert into private.nea_fetches (feed, slot, status, error) values ('four_day', now() - interval '4 days', 'failed', 'old');
  perform public.claim_nea_fetches('test-secret');
  if exists (select 1 from private.nea_fetches where slot < now() - interval '3 days') then raise exception 'prune'; end if;
  checks := checks + 1;

  raise notice 'FR-022 NEA weather: % checks passed', checks;
end $$;
rollback;
