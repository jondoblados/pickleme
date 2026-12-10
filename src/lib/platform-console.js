// Multiple groups, phase 7 (FR-023): pure helpers for the platform console.

/** Groups whose name contains every word typed, ignoring case and extra spaces. Keeps the server's order. */
export function filterGroups(groups, query) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  if (!Array.isArray(groups)) return []
  if (!words.length) return groups
  return groups.filter(g => { const n = String(g.name).toLowerCase(); return words.every(w => n.includes(w)) })
}

/** How the platform admin relates to the group, for the chip on each row. */
export function roleLabel(role) {
  if (role === 'admin') return "You're admin"
  if (role === 'organiser') return "You're organiser"
  if (role === 'player') return "You're a player"
  return 'Not a member'
}

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** The admin line: names, a pending first admin, or a warning when the group has none. */
export function adminLine(g) {
  const names = Array.isArray(g.admins) ? g.admins : []
  if (names.length) return `${names.length === 1 ? 'Admin' : 'Admins'}: ${names.join(', ')}${g.admin_pending ? ' · first admin pending' : ''}`
  return g.admin_pending ? 'First admin pending sign-up' : 'No admin'
}

/** "12 members · 3 upcoming games". */
export function countsLine(g) {
  return `${plural(g.member_count ?? 0, 'member')} · ${plural(g.upcoming_games ?? 0, 'upcoming game')}`
}

/** Short date like "10 Dec 2026" in the group's timezone, or a dash. */
export function shortDate(iso, timeZone) {
  if (!iso) return '—'
  try { return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone }).format(new Date(iso)) }
  catch { return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)) }
}

/** The group object the Activity log needs. Non-members read it as a platform admin (read-only, recorded). */
export function consoleLogGroup(g) {
  return { id: g.id, name: g.name, timezone: g.timezone, role: g.my_role ?? 'player', default_capacity: 0 }
}

/** True when this row's log is read as oversight rather than as the group's admin. */
export const isOversight = g => g?.my_role !== 'admin'
