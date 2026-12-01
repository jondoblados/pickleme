-- FR-022: official NEA/MSS forecasts (data.gov.sg) as a per-group weather source.
--
-- Design (see feature-requests/FR-022-nea-weather.md):
--  * groups.weather_source chooses what the game card shows: 'open_meteo' (default, unchanged) or 'nea'.
--    Only admins can change it (set_weather_source), and every change is audit-logged.
--  * Each confirmed venue gets an NEA forecast area (one of the 47 two-hour-forecast areas). The app finds
--    it from the postal code (OneMap -> planning-area boundary, nearest label point as fallback) and
--    saves it with set_weather_venue_area; organisers can override it.
--  * Edge Function `weather-fetch-nea` fetches three island-wide feeds and stores them in one shared
--    cache. Feeds are island-wide, so one fetch serves every venue and game. Cadence per feed:
--      two_hr 15 min · twenty_four_hr 1 h · four_day 6 h
--    Fetching runs only while a game at a venue with an NEA area is in its weather window, whatever the
--    group's selected source, so switching takes effect straight away.
--  * A failed or invalid response never replaces an earlier good forecast.
--  * Open-Meteo (FR-017) is untouched apart from renaming its read function; it keeps running.
--  * The schedule is NOT created here; see supabase/rollout/fr022_enable_nea_schedule.sql (next step).

-- ---------- 1. Per-group source setting ----------
alter table public.groups
  add column weather_source text not null default 'open_meteo'
    check (weather_source in ('open_meteo', 'nea'));

-- ---------- 2. NEA forecast areas (from the live two-hour feed's area_metadata, 2026-12-01) ----------
-- Label points are where NEA draws the area name, not boundaries. region is the 24-hour feed region
-- (north/south/east/west/central). NEA publishes no official area-to-region table, so each area is
-- assigned to the nearest of NEA's five region label points (from the PSI feed's regionMetadata),
-- with four reviewed exceptions: Clementi -> west, Bukit Timah -> central, Marine Parade -> east,
-- Bukit Panjang -> west. If region is null the card uses the 24-hour general forecast.
create table private.nea_areas (
  name      text primary key,
  latitude  numeric(9, 6) not null,
  longitude numeric(9, 6) not null,
  region    text check (region in ('north', 'south', 'east', 'west', 'central'))
);
insert into private.nea_areas (name, latitude, longitude) values
  ('Ang Mo Kio', 1.375, 103.839),
  ('Bedok', 1.321, 103.924),
  ('Bishan', 1.350772, 103.839),
  ('Boon Lay', 1.304, 103.701),
  ('Bukit Batok', 1.353, 103.754),
  ('Bukit Merah', 1.277, 103.819),
  ('Bukit Panjang', 1.362, 103.77195),
  ('Bukit Timah', 1.325, 103.791),
  ('Central Water Catchment', 1.38, 103.805),
  ('Changi', 1.357, 103.987),
  ('Choa Chu Kang', 1.377, 103.745),
  ('City', 1.292, 103.844),
  ('Clementi', 1.315, 103.76),
  ('Geylang', 1.318, 103.884),
  ('Hougang', 1.361218, 103.886),
  ('Jalan Bahar', 1.347, 103.67),
  ('Jurong East', 1.326, 103.737),
  ('Jurong Island', 1.266, 103.699),
  ('Jurong West', 1.34039, 103.705),
  ('Kallang', 1.312, 103.862),
  ('Lim Chu Kang', 1.423, 103.717332),
  ('Mandai', 1.419, 103.812),
  ('Marine Parade', 1.297, 103.891),
  ('Novena', 1.327, 103.826),
  ('Pasir Ris', 1.37, 103.948),
  ('Paya Lebar', 1.358, 103.914),
  ('Pioneer', 1.315, 103.675),
  ('Pulau Tekong', 1.403, 104.053),
  ('Pulau Ubin', 1.404, 103.96),
  ('Punggol', 1.401, 103.904),
  ('Queenstown', 1.291, 103.78576),
  ('Seletar', 1.404, 103.869),
  ('Sembawang', 1.445, 103.818495),
  ('Sengkang', 1.384, 103.891443),
  ('Sentosa', 1.243, 103.832),
  ('Serangoon', 1.357, 103.865),
  ('Southern Islands', 1.208, 103.842),
  ('Sungei Kadut', 1.413, 103.756),
  ('Tampines', 1.345, 103.944),
  ('Tanglin', 1.308, 103.813),
  ('Tengah', 1.374, 103.715),
  ('Toa Payoh', 1.334304, 103.856327),
  ('Tuas', 1.294947, 103.635),
  ('Western Islands', 1.205926, 103.746),
  ('Western Water Catchment', 1.405, 103.689),
  ('Woodlands', 1.432, 103.786528),
  ('Yishun', 1.418, 103.839);
update private.nea_areas set region = 'central' where name in (
  'Ang Mo Kio', 'Bishan', 'Bukit Timah', 'Central Water Catchment', 'Novena', 'Serangoon', 'Toa Payoh');
update private.nea_areas set region = 'east' where name in (
  'Bedok', 'Changi', 'Hougang', 'Marine Parade', 'Pasir Ris', 'Paya Lebar', 'Pulau Tekong', 'Pulau Ubin', 'Punggol', 'Sengkang', 'Tampines');
update private.nea_areas set region = 'north' where name in (
  'Mandai', 'Seletar', 'Sembawang', 'Sungei Kadut', 'Woodlands', 'Yishun');
update private.nea_areas set region = 'south' where name in (
  'Bukit Merah', 'City', 'Geylang', 'Kallang', 'Queenstown', 'Sentosa', 'Southern Islands', 'Tanglin', 'Western Islands');
update private.nea_areas set region = 'west' where name in (
  'Boon Lay', 'Bukit Batok', 'Bukit Panjang', 'Choa Chu Kang', 'Clementi', 'Jalan Bahar', 'Jurong East', 'Jurong Island', 'Jurong West', 'Lim Chu Kang', 'Pioneer', 'Tengah', 'Tuas', 'Western Water Catchment');
-- Every area must have a region.
do $$ begin
  if exists (select 1 from private.nea_areas where region is null) then raise exception 'nea_area_region_missing'; end if;
end $$;
revoke all on private.nea_areas from public, anon, authenticated;

-- ---------- 3. Venue area ----------
alter table public.weather_venues
  add column nea_area text references private.nea_areas (name) on update cascade,
  add column nea_area_method text check (nea_area_method in ('boundary', 'nearest', 'override')),
  add column nea_area_set_by uuid references auth.users (id) on delete set null,
  add column nea_area_set_at timestamptz,
  add constraint weather_venues_nea_area_method_chk check ((nea_area is null) = (nea_area_method is null));

-- Fallback when no planning-area boundary contains the venue.
create or replace function private.nearest_nea_area(p_lat numeric, p_lon numeric)
returns text language sql stable set search_path = '' as $$
  select name from private.nea_areas
  order by (latitude - p_lat)^2 + ((longitude - p_lon) * cos(radians(p_lat)))^2 limit 1;
$$;
revoke all on function private.nearest_nea_area(numeric, numeric) from public, anon, authenticated;

-- ---------- 4. Shared NEA cache: one row per feed per slot ----------
create table private.nea_fetches (
  id           bigint generated always as identity primary key,
  feed         text not null check (feed in ('two_hr', 'twenty_four_hr', 'four_day')),
  slot         timestamptz not null,
  status       text not null default 'claimed' check (status in ('claimed', 'succeeded', 'failed')),
  attempts     int not null default 1,
  claimed_at   timestamptz not null default now(),
  completed_at timestamptz,
  error        text,
  payload      jsonb,                -- the response's "data" object
  issued_at    timestamptz,          -- provider update timestamp
  valid_from   timestamptz,
  valid_to     timestamptz,
  unique (feed, slot),
  check ((status = 'succeeded') = (payload is not null))
);
create index nea_fetches_success_idx on private.nea_fetches (feed, issued_at desc) where status = 'succeeded';
revoke all on private.nea_fetches from public, anon, authenticated;

create or replace function private.nea_slot(p_feed text, p_now timestamptz)
returns timestamptz language sql immutable set search_path = '' as $$
  select case p_feed
    when 'two_hr'         then date_bin('15 minutes', p_now, timestamptz '2000-01-01 00:00+00')
    when 'twenty_four_hr' then date_trunc('hour', p_now)
    when 'four_day'       then date_bin('6 hours', p_now, timestamptz '2000-01-01 00:00+08')
  end;
$$;

-- Any non-cancelled game, at a venue with an NEA area, inside its FR-017 weather window.
create or replace function private.nea_eligible(p_now timestamptz)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.games g
    join public.groups gr on gr.id = g.group_id
    join public.weather_venues v on v.group_id = g.group_id and v.location_key = private.location_key(g.location)
    cross join lateral private.weather_window(g.starts_at, g.ends_at, gr.timezone) w
    where g.status <> 'cancelled' and v.nea_area is not null
      and p_now >= w.active_from and p_now < w.active_until);
$$;
revoke all on function private.nea_slot(text, timestamptz), private.nea_eligible(timestamptz)
  from public, anon, authenticated;

-- ---------- 5. Payload validation (shapes checked against live responses, 2026-12-01) ----------
-- p is the response's "data" object. The Edge Function also checks code = 0 before sending.
create or replace function private.nea_payload_ok(p_feed text, p jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare i jsonb; r jsonb; n int;
begin
  if jsonb_typeof(p) is distinct from 'object' then return false; end if;
  if p_feed = 'two_hr' then
    i := p->'items'->0;
    n := jsonb_array_length(i->'forecasts');
    return jsonb_typeof(p->'area_metadata') = 'array'
       and n between 40 and 60
       and i->>'update_timestamp' is not null
       and i->'valid_period'->>'start' is not null and i->'valid_period'->>'end' is not null
       and not exists (select 1 from jsonb_array_elements(i->'forecasts') f
                       where f->>'area' is null or f->>'forecast' is null);
  end if;
  r := p->'records'->0;
  if r is null or r->>'updatedTimestamp' is null then return false; end if;
  if p_feed = 'twenty_four_hr' then
    return r->'general'->'forecast'->>'text' is not null
       and jsonb_typeof(r->'general'->'temperature'->'low') = 'number'
       and jsonb_typeof(r->'general'->'temperature'->'high') = 'number'
       and r->'general'->'validPeriod'->>'start' is not null
       and jsonb_typeof(r->'periods') = 'array' and jsonb_array_length(r->'periods') between 1 and 6;
  elsif p_feed = 'four_day' then
    return jsonb_typeof(r->'forecasts') = 'array' and jsonb_array_length(r->'forecasts') between 1 and 7
       and not exists (select 1 from jsonb_array_elements(r->'forecasts') f
                       where f->>'timestamp' is null or f->'forecast'->>'text' is null
                          or jsonb_typeof(f->'temperature'->'low') is distinct from 'number'
                          or jsonb_typeof(f->'temperature'->'high') is distinct from 'number');
  end if;
  return false;
end $$;
revoke all on function private.nea_payload_ok(text, jsonb) from public, anon, authenticated;

-- ---------- 6. Worker RPCs (Edge Function, shared outbox secret) ----------
-- Claims each feed whose slot hasn't been fetched yet. A claim abandoned for 5 minutes may be retried
-- once in the same slot. The unique (feed, slot) row stops concurrent invocations double-fetching.
create or replace function public.claim_nea_fetches(p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_out jsonb;
begin
  if not private.outbox_secret_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from private.nea_fetches where slot < now() - interval '3 days';
  if not private.nea_eligible(now()) then return '[]'::jsonb; end if;
  with ins as (
    insert into private.nea_fetches (feed, slot)
    select f, private.nea_slot(f, now()) from unnest(array['two_hr', 'twenty_four_hr', 'four_day']) f
    on conflict (feed, slot) do nothing
    returning id, feed
  ), rec as (
    update private.nea_fetches x set attempts = x.attempts + 1, claimed_at = now()
    where x.slot = private.nea_slot(x.feed, now()) and x.status = 'claimed' and x.attempts < 2
      and x.claimed_at < now() - interval '5 minutes'
    returning x.id, x.feed
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', y.id, 'feed', y.feed) order by y.id), '[]'::jsonb)
    into v_out from (select * from ins union all select * from rec) y;
  return v_out;
end $$;

create or replace function public.complete_nea_fetch(p_secret text, p_id bigint, p_payload jsonb, p_error text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_row private.nea_fetches; v_issued timestamptz; v_from timestamptz; v_to timestamptz;
begin
  if not private.outbox_secret_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_row from private.nea_fetches where id = p_id and status = 'claimed' for update;
  if not found then return false; end if;
  if p_error is null and private.nea_payload_ok(v_row.feed, p_payload) then
    if v_row.feed = 'two_hr' then
      v_issued := (p_payload->'items'->0->>'update_timestamp')::timestamptz;
      v_from   := (p_payload->'items'->0->'valid_period'->>'start')::timestamptz;
      v_to     := (p_payload->'items'->0->'valid_period'->>'end')::timestamptz;
    elsif v_row.feed = 'twenty_four_hr' then
      v_issued := (p_payload->'records'->0->>'updatedTimestamp')::timestamptz;
      v_from   := (p_payload->'records'->0->'general'->'validPeriod'->>'start')::timestamptz;
      v_to     := (p_payload->'records'->0->'general'->'validPeriod'->>'end')::timestamptz;
    else
      v_issued := (p_payload->'records'->0->>'updatedTimestamp')::timestamptz;
    end if;
    update private.nea_fetches set status = 'succeeded', payload = p_payload, issued_at = v_issued,
           valid_from = v_from, valid_to = v_to, completed_at = now(), error = null where id = p_id;
  else
    update private.nea_fetches set status = 'failed', completed_at = now(),
           error = left(coalesce(p_error, 'invalid_payload'), 300) where id = p_id;
  end if;
  return true;
end $$;
revoke all on function public.claim_nea_fetches(text), public.complete_nea_fetch(text, bigint, jsonb, text)
  from public, authenticated;
grant execute on function public.claim_nea_fetches(text), public.complete_nea_fetch(text, bigint, jsonb, text)
  to anon, service_role;

create or replace function private.kick_nea_weather_fetch()
returns void language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  if not private.nea_eligible(now()) then return; end if;
  select replace(decrypted_secret, 'send-promotions', 'weather-fetch-nea') into v_url
    from vault.decrypted_secrets where name = 'pickleme_send_promotions_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'pickleme_outbox_secret';
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(url := v_url, body := '{}'::jsonb,
    headers := jsonb_build_object('content-type', 'application/json', 'x-outbox-secret', v_secret),
    timeout_milliseconds := 60000);
end $$;
revoke all on function private.kick_nea_weather_fetch() from public, anon, authenticated;

-- ---------- 7. Admin: choose the group's weather source ----------
create or replace function public.set_weather_source(p_group_id uuid, p_source text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_uid(); v_prev text;
begin
  if not private.has_role(p_group_id, array['admin']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_source is null or p_source not in ('open_meteo', 'nea') then
    raise exception 'invalid_weather_source' using errcode = '22023';
  end if;
  select weather_source into v_prev from public.groups where id = p_group_id for update;
  if v_prev = p_source then return p_source; end if;
  update public.groups set weather_source = p_source where id = p_group_id;
  perform private.audit(p_group_id, null, 'weather_source_set', null,
    jsonb_build_object('source', p_source, 'previous_source', v_prev));
  return p_source;
end $$;

-- ---------- 8. Organiser/admin: set or clear the venue's NEA area ----------
-- p_method: 'boundary' (planning-area match), 'nearest' (label-point fallback) or 'override'.
-- p_area null clears it. 'nearest' with a null area lets the server pick from the venue coordinates.
create or replace function public.set_weather_venue_area(p_game_id uuid, p_area text, p_method text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_uid(); g public.games; v public.weather_venues; v_area text;
begin
  select * into g from public.games where id = p_game_id;
  if not found then raise exception 'game_not_found' using errcode = 'P0002'; end if;
  if not private.has_role(g.group_id, array['organiser', 'admin']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v from public.weather_venues
    where group_id = g.group_id and location_key = private.location_key(g.location) for update;
  if not found then raise exception 'weather_venue_required' using errcode = '22023'; end if;
  if p_method is not null and p_method not in ('boundary', 'nearest', 'override') then
    raise exception 'invalid_nea_area' using errcode = '22023';
  end if;
  v_area := case when p_method = 'nearest' and p_area is null
                 then private.nearest_nea_area(v.latitude, v.longitude) else p_area end;
  if v_area is not null and (p_method is null or not exists (select 1 from private.nea_areas where name = v_area)) then
    raise exception 'invalid_nea_area' using errcode = '22023';
  end if;
  update public.weather_venues set nea_area = v_area,
         nea_area_method = case when v_area is null then null else p_method end,
         nea_area_set_by = v_uid, nea_area_set_at = now()
   where id = v.id;
  perform private.audit(g.group_id, g.id, 'weather_area_set', null, jsonb_build_object(
    'location', v.location_text, 'area', v_area, 'method', p_method, 'previous_area', v.nea_area));
  return jsonb_build_object('area', v_area, 'method', case when v_area is null then null else p_method end);
end $$;

-- Lists the 47 areas for the organiser override picker.
create or replace function public.list_nea_areas()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'latitude', latitude, 'longitude', longitude)
                            order by name), '[]'::jsonb) from private.nea_areas;
$$;

revoke all on function public.set_weather_source(uuid, text), public.set_weather_venue_area(uuid, text, text),
  public.list_nea_areas() from public, anon;
grant execute on function public.set_weather_source(uuid, text), public.set_weather_venue_area(uuid, text, text),
  public.list_nea_areas() to authenticated;

-- ---------- 9. Member read ----------
-- The FR-017 reader becomes the Open-Meteo branch; a new NEA reader is added; the public wrapper
-- (FR-021 visibility check) dispatches on the group's source and tags the result with 'source'.
alter function private.get_game_weather(uuid) rename to get_open_meteo_weather;

create or replace function private.get_nea_weather(p_game_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  g public.games; gr public.groups; v public.weather_venues; w record; v_manage boolean;
  t private.nea_fetches; d private.nea_fetches; f private.nea_fetches;
  v_region text; v_two jsonb; v_day jsonb; v_four jsonb; v_last timestamptz; v_last_failed boolean;
begin
  select * into g from public.games where id = p_game_id;
  if not found then raise exception 'game_not_found' using errcode = 'P0002'; end if;
  if not private.is_member(g.group_id) then raise exception 'not_member' using errcode = '42501'; end if;
  select * into gr from public.groups where id = g.group_id;
  v_manage := private.has_role(g.group_id, array['organiser', 'admin']::public.member_role[]);
  select * into w from private.weather_window(g.starts_at, g.ends_at, gr.timezone);

  select * into v from public.weather_venues
    where group_id = g.group_id and location_key = private.location_key(g.location);
  if not found then
    return jsonb_build_object('state', case when private.location_key(g.location) is null then 'no_location'
                                            else 'not_configured' end,
      'can_manage', v_manage, 'location', g.location, 'now', now());
  end if;
  if v.nea_area is null then
    return jsonb_build_object('state', 'area_not_set', 'can_manage', v_manage, 'location', g.location,
      'venue', jsonb_build_object('address', v.address, 'latitude', v.latitude, 'longitude', v.longitude),
      'now', now());
  end if;
  select region into v_region from private.nea_areas where name = v.nea_area;

  select * into t from private.nea_fetches where feed = 'two_hr' and status = 'succeeded'
    order by issued_at desc, id desc limit 1;
  select * into d from private.nea_fetches where feed = 'twenty_four_hr' and status = 'succeeded'
    order by issued_at desc, id desc limit 1;
  select * into f from private.nea_fetches where feed = 'four_day' and status = 'succeeded'
    order by issued_at desc, id desc limit 1;
  select x.claimed_at, x.status = 'failed' into v_last, v_last_failed from private.nea_fetches x
    order by x.claimed_at desc, x.id desc limit 1;

  -- Two-hour: only if its window overlaps the game; the card states how much of the game it covers.
  if t.id is not null and t.valid_to > g.starts_at and t.valid_from < g.ends_at then
    select jsonb_build_object('area', v.nea_area, 'forecast', e->>'forecast',
        'valid_from', t.valid_from, 'valid_to', t.valid_to,
        'valid_text', t.payload->'items'->0->'valid_period'->>'text',
        'issued_at', t.issued_at, 'fetched_at', t.completed_at,
        'covers_from', greatest(t.valid_from, g.starts_at), 'covers_to', least(t.valid_to, g.ends_at),
        'covers_whole_game', t.valid_from <= g.starts_at and t.valid_to >= g.ends_at)
      into v_two from jsonb_array_elements(t.payload->'items'->0->'forecasts') e
      where e->>'area' = v.nea_area;
  end if;

  -- 24-hour: general forecast plus the 6/12-hour periods that overlap the game (region if mapped).
  if d.id is not null and d.valid_to > g.starts_at and d.valid_from < g.ends_at then
    select jsonb_build_object(
        'forecast', d.payload->'records'->0->'general'->'forecast'->>'text',
        'temp_low', d.payload->'records'->0->'general'->'temperature'->'low',
        'temp_high', d.payload->'records'->0->'general'->'temperature'->'high',
        'humidity_low', d.payload->'records'->0->'general'->'relativeHumidity'->'low',
        'humidity_high', d.payload->'records'->0->'general'->'relativeHumidity'->'high',
        'wind', d.payload->'records'->0->'general'->'wind',
        'valid_from', d.valid_from, 'valid_to', d.valid_to,
        'issued_at', d.issued_at, 'fetched_at', d.completed_at, 'region', v_region,
        'periods', coalesce((select jsonb_agg(jsonb_build_object(
              'from', p->'timePeriod'->>'start', 'to', p->'timePeriod'->>'end',
              'text', p->'timePeriod'->>'text',
              'forecast', p->'regions'->v_region->>'text') order by o)
            from jsonb_array_elements(d.payload->'records'->0->'periods') with ordinality x(p, o)
            where v_region is not null
              and (p->'timePeriod'->>'end')::timestamptz > g.starts_at
              and (p->'timePeriod'->>'start')::timestamptz < g.ends_at), '[]'::jsonb))
      into v_day;
  end if;

  -- Four-day: the entry for the game date (island-wide).
  if f.id is not null then
    select jsonb_build_object('date', w.game_date, 'forecast', e->'forecast'->>'text',
        'summary', e->'forecast'->>'summary',
        'temp_low', e->'temperature'->'low', 'temp_high', e->'temperature'->'high',
        'wind', e->'wind', 'issued_at', f.issued_at, 'fetched_at', f.completed_at)
      into v_four from jsonb_array_elements(f.payload->'records'->0->'forecasts') e
      where ((e->>'timestamp')::timestamptz at time zone gr.timezone)::date = w.game_date;
  end if;

  return jsonb_build_object(
    'state', case when g.status = 'cancelled' then 'cancelled' else 'configured' end,
    'can_manage', v_manage, 'now', now(), 'timezone', gr.timezone, 'location', g.location,
    'venue', jsonb_build_object('address', v.address, 'latitude', v.latitude, 'longitude', v.longitude,
                                'area', v.nea_area, 'area_method', v.nea_area_method),
    'game', jsonb_build_object('starts_at', g.starts_at, 'ends_at', g.ends_at, 'date', w.game_date),
    'active_from', w.active_from, 'active_until', w.active_until,
    'last_attempt_at', v_last, 'last_attempt_failed', coalesce(v_last_failed, false),
    'forecast', case when v_two is null and v_day is null and v_four is null then null else
      jsonb_build_object('provider', 'NEA/MSS', 'two_hour', v_two, 'twenty_four_hour', v_day,
                         'four_day', v_four) end);
end $$;
revoke all on function private.get_open_meteo_weather(uuid), private.get_nea_weather(uuid)
  from public, anon, authenticated, service_role;

create or replace function public.get_game_weather(p_game_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare g public.games; v_source text;
begin
  perform private.require_uid();
  g := private.require_visible_game(p_game_id);
  select weather_source into v_source from public.groups where id = g.group_id;
  return jsonb_build_object('source', v_source) ||
    case v_source when 'nea' then private.get_nea_weather(p_game_id)
                  else private.get_open_meteo_weather(p_game_id) end;
end $$;
revoke all on function public.get_game_weather(uuid) from public, anon;
grant execute on function public.get_game_weather(uuid) to authenticated;
