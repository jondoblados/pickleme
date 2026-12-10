-- FR-001 (multiple groups, phase 2): platform admins create groups.
--
-- Design (see feature-requests.md, FR-001 and FR-023):
--  * Only platform admins (FR-023, private.is_platform_admin()) can call public.create_group.
--  * Inputs are checked the same way as the existing table rules and rename_group (FR-011):
--      name              trimmed, inner spaces collapsed, 1-80 characters ............ invalid_group_name
--      name              not already used by another group (case-insensitive) ....... group_name_taken
--      timezone          an IANA name known to Postgres (no posix/ or right/ aliases)  invalid_timezone
--      default_capacity  1-200 ...................................................... invalid_capacity
--      admin email       basic address shape ........................................ invalid_email
--  * First admin:
--      - no email given: the platform admin who creates the group becomes its admin;
--      - email of an existing account: that person becomes admin straight away ('assigned');
--      - email with no account yet: saved in private.bootstrap_admins and applied by the existing
--        sign-up trigger (private.handle_new_user) when they first sign in ('pending').
--    When someone else is named, the platform admin is NOT added to the group. Oversight comes from the
--    platform role (FR-023), not from membership.
--  * private.bootstrap_admins was keyed by email alone, so one email could wait on only one group. The key
--    becomes (email, group_id). The trigger already handles several rows per email.
--  * Each creation writes one 'group_created' event to the new group's activity log, with the settings,
--    how the admin was assigned and, for a pending admin, a masked email only.

-- ---------- 1. Allow one email to be the pending admin of several groups ----------
alter table private.bootstrap_admins drop constraint bootstrap_admins_pkey;
alter table private.bootstrap_admins add primary key (email, group_id);

-- ---------- 2. create_group ----------
create or replace function public.create_group(
  p_name text,
  p_timezone text default 'Asia/Singapore',
  p_default_capacity int default 16,
  p_admin_email text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_uid();
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_tz text := btrim(coalesce(p_timezone, ''));
  v_email text := nullif(lower(btrim(coalesce(p_admin_email, ''))), '');
  v_group uuid; v_admin uuid; v_status text;
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(v_name) not between 1 and 80 then raise exception 'invalid_group_name' using errcode = '22023'; end if;
  if v_tz ~ '^(posix|right)/' or not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    raise exception 'invalid_timezone' using errcode = '22023';
  end if;
  if p_default_capacity is null or p_default_capacity not between 1 and 200 then
    raise exception 'invalid_capacity' using errcode = '22023';
  end if;
  if v_email is not null and (char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'invalid_email' using errcode = '22023';
  end if;

  -- Serialise creations so two calls with the same name cannot both pass the duplicate check.
  perform pg_catalog.pg_advisory_xact_lock(hashtext('pickleme.create_group'));
  if exists (select 1 from public.groups where lower(name) = lower(v_name)) then
    raise exception 'group_name_taken' using errcode = '23505';
  end if;

  insert into public.groups (name, timezone, default_capacity)
  values (v_name, v_tz, p_default_capacity) returning id into v_group;

  if v_email is null then
    v_admin := me; v_status := 'self';
  else
    select id into v_admin from auth.users where lower(email) = v_email order by created_at limit 1;
    v_status := case when v_admin is null then 'pending' else 'assigned' end;
  end if;

  if v_admin is not null then
    insert into public.group_members (group_id, user_id, role) values (v_group, v_admin, 'admin')
    on conflict (group_id, user_id) do update set role = 'admin';
  else
    insert into private.bootstrap_admins (email, group_id) values (v_email, v_group);
  end if;

  perform private.audit(v_group, null, 'group_created', v_admin, jsonb_strip_nulls(jsonb_build_object(
    'name', v_name, 'timezone', v_tz, 'default_capacity', p_default_capacity, 'admin_status', v_status,
    'masked_email', case when v_status = 'pending' then private.mask_email(v_email) end,
    'by_platform_admin', true)));

  return jsonb_strip_nulls(jsonb_build_object('id', v_group, 'name', v_name, 'timezone', v_tz,
    'default_capacity', p_default_capacity, 'admin_status', v_status,
    'admin_user_id', v_admin, 'pending_admin', case when v_status = 'pending' then private.mask_email(v_email) end));
end $$;
revoke all on function public.create_group(text, text, int, text) from public, anon;
grant execute on function public.create_group(text, text, int, text) to authenticated;

-- ---------- 3. Activity log: show group_created details ----------
create or replace function private.activity_details(p_action text,p_details jsonb)
returns jsonb language sql immutable set search_path='' as $$
  select case p_action
    when 'game_updated' then jsonb_strip_nulls(jsonb_build_object('changes',p_details->'changes',
      'capacity',p_details->'capacity','previous_capacity',p_details->'previous_capacity'))
    when 'game_deleted' then jsonb_strip_nulls(jsonb_build_object('registrations',p_details->'registrations'))
    when 'role_changed' then jsonb_strip_nulls(jsonb_build_object('role',p_details->'role'))
    when 'attendance_changed' then jsonb_strip_nulls(jsonb_build_object('previous',p_details->'previous','status',p_details->'status'))
    when 'group_renamed' then jsonb_strip_nulls(jsonb_build_object('old_name',p_details->'old_name','new_name',p_details->'new_name'))
    -- FR-001: group settings at creation, and how the first admin was assigned. Never a full email.
    when 'group_created' then jsonb_strip_nulls(jsonb_build_object('name',p_details->'name','timezone',p_details->'timezone',
      'default_capacity',p_details->'default_capacity','admin_status',p_details->'admin_status',
      'masked_email',p_details->'masked_email','by_platform_admin',p_details->'by_platform_admin'))
    when 'promoted' then jsonb_strip_nulls(jsonb_build_object('count',p_details->'count','triggered_by',p_details->'triggered_by'))
    when 'verification_resent' then jsonb_strip_nulls(jsonb_build_object('masked_email',p_details->'masked_email'))
    when 'pending_signup_dismissed' then jsonb_strip_nulls(jsonb_build_object('masked_email',p_details->'masked_email'))
    when 'status_cancelled' then jsonb_strip_nulls(jsonb_build_object('reason',p_details->'reason','reason_code',p_details->'reason_code'))
    when 'cancel_reason_updated' then jsonb_strip_nulls(jsonb_build_object('changes',jsonb_build_object(
      'cancel_reason',jsonb_build_object('before',p_details->'previous_reason','after',p_details->'reason'))))
    -- FR-021: amounts only. Payee and slot-confirmation numbers are never stored in or returned from the log.
    when 'fee_changed' then jsonb_build_object('changes',jsonb_build_object('court_fee',jsonb_build_object(
      'before',case when p_details->>'previous_cents' is null then 'None'
                    else 'SGD ' || to_char((p_details->>'previous_cents')::numeric / 100, 'FM999990.00') end,
      'after',case when p_details->>'fee_cents' is null then 'None'
                   else 'SGD ' || to_char((p_details->>'fee_cents')::numeric / 100, 'FM999990.00') end)))
    else '{}'::jsonb end;
$$;
revoke all on function private.activity_details(text,jsonb) from public,anon,authenticated;
