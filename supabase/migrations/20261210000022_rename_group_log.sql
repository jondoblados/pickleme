-- Fix: group rename entries in the activity log showed no names.
--
-- rename_group (FR-011) logged {from, to}, but private.activity_details (FR-013) read {old_name, new_name}, so the
-- log dropped both names. This migration:
--  * makes rename_group log {old_name, new_name} from now on;
--  * makes activity_details return a rename as changes.group_name {before, after}, so the log shows it like
--    other edits, and reads the old {from, to} keys too, so earlier rename entries show their names.
-- No stored events are changed.

create or replace function public.rename_group(p_group_id uuid, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare old_name text; new_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  perform private.require_uid();
  if not private.has_role(p_group_id, array['admin']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(new_name) not between 1 and 80 then raise exception 'invalid_group_name' using errcode = '22023'; end if;
  select name into old_name from public.groups where id = p_group_id for update;
  if old_name is distinct from new_name then
    update public.groups set name = new_name where id = p_group_id;
    perform private.audit(p_group_id, null, 'group_renamed', null, jsonb_build_object('old_name', old_name, 'new_name', new_name));
  end if;
  return jsonb_build_object('id', p_group_id, 'name', new_name, 'changed', old_name is distinct from new_name);
end $$;
revoke all on function public.rename_group(uuid, text) from public, anon;
grant execute on function public.rename_group(uuid, text) to authenticated;

create or replace function private.activity_details(p_action text,p_details jsonb)
returns jsonb language sql immutable set search_path='' as $$
  select case p_action
    when 'game_updated' then jsonb_strip_nulls(jsonb_build_object('changes',p_details->'changes',
      'capacity',p_details->'capacity','previous_capacity',p_details->'previous_capacity'))
    when 'game_deleted' then jsonb_strip_nulls(jsonb_build_object('registrations',p_details->'registrations'))
    when 'role_changed' then jsonb_strip_nulls(jsonb_build_object('role',p_details->'role'))
    when 'attendance_changed' then jsonb_strip_nulls(jsonb_build_object('previous',p_details->'previous','status',p_details->'status'))
    -- rename_group wrote {from, to} until 2026-12-10, so read both key styles.
    when 'group_renamed' then jsonb_build_object('changes',jsonb_build_object('group_name',jsonb_strip_nulls(jsonb_build_object(
      'before',coalesce(p_details->'old_name',p_details->'from'),'after',coalesce(p_details->'new_name',p_details->'to')))))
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
