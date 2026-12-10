// FR-001 UI: checks for the Create group form. They mirror public.create_group, which checks again on the server.
export const GROUP_NAME_MAX = 80
export const CAPACITY_MIN = 1
export const CAPACITY_MAX = 200
export const DEFAULT_TIMEZONE = 'Asia/Singapore'
export const DEFAULT_CAPACITY = 16
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Collapses runs of spaces and trims, the same way the server stores the name. */
export const normaliseGroupName = (s) => String(s ?? '').trim().replace(/\s+/g, ' ')

/** Timezones offered in the form: the browser's list, Asia/Singapore first, without posix/ and right/ aliases. */
export function timezoneOptions(list) {
  let all = list
  if (!all) { try { all = Intl.supportedValuesOf('timeZone') } catch { all = [] } }
  const clean = [...new Set(all.filter(z => typeof z === 'string' && z && !/^(posix|right)\//.test(z)))]
  return [DEFAULT_TIMEZONE, ...clean.filter(z => z !== DEFAULT_TIMEZONE).sort()]
}

/**
 * Returns { ok, errors, value }. errors maps a field to a message; value holds the cleaned input for create_group.
 * adminMode is 'self' (the platform admin becomes the group's admin) or 'other' (someone named by email).
 */
export function validateNewGroup({ name, timezone, capacity, adminMode, adminEmail }, existingNames = []) {
  const errors = {}
  const cleanName = normaliseGroupName(name)
  if (!cleanName) errors.name = 'Enter a group name.'
  else if (cleanName.length > GROUP_NAME_MAX) errors.name = `Keep the name to ${GROUP_NAME_MAX} characters.`
  else if (existingNames.some(n => normaliseGroupName(n).toLowerCase() === cleanName.toLowerCase()))
    errors.name = 'You already have a group with this name.'
  const tz = String(timezone ?? '').trim()
  if (!tz || /^(posix|right)\//.test(tz)) errors.timezone = 'Choose a timezone.'
  const cap = Number(capacity)
  if (!Number.isInteger(cap) || cap < CAPACITY_MIN || cap > CAPACITY_MAX)
    errors.capacity = `Enter a whole number from ${CAPACITY_MIN} to ${CAPACITY_MAX}.`
  let email = null
  if (adminMode === 'other') {
    email = String(adminEmail ?? '').trim().toLowerCase()
    if (!email) errors.adminEmail = "Enter the first admin's email."
    else if (email.length > 254 || !EMAIL.test(email)) errors.adminEmail = 'Enter a valid email address.'
  }
  const ok = Object.keys(errors).length === 0
  return { ok, errors, value: ok ? { name: cleanName, timezone: tz, capacity: cap, adminEmail: email } : null }
}

/** What to tell the platform admin after create_group succeeds, and whether to open the new group. */
export function createdGroupOutcome(result) {
  const name = result?.name ?? 'The group'
  if (result?.admin_status === 'self')
    return { open: true, title: `${name} is ready`, detail: "You're its admin. Invite members from Members & invites." }
  if (result?.admin_status === 'assigned')
    return { open: false, title: `${name} is ready`,
      detail: "The account with that email is now its admin. You're not a member, so it won't appear in your group picker." }
  return { open: false, title: `${name} is ready`,
    detail: `${result?.pending_admin ?? 'That email'} will become its admin the first time they sign in to PickleMe with that email. ` +
      "No email is sent, so share the PickleMe link with them. You're not a member, so it won't appear in your group picker." }
}
