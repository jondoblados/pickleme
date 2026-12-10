// FR-002 phase 3: which group the app is showing. Pure helpers; the caller does the storage I/O.
// The choice is saved per user on this device, so two accounts on one browser keep separate choices.
export const SELECTED_GROUP_PREFIX = 'pickleme.selectedGroup.'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function selectedGroupKey(userId) { return SELECTED_GROUP_PREFIX + userId }

/** The saved group id, or null when nothing (or something malformed) is stored. */
export function readSelectedGroup(raw) { return typeof raw === 'string' && UUID.test(raw) ? raw.toLowerCase() : null }

/**
 * The group to show: the saved one if the user is still a member, otherwise their first group
 * (groups arrive sorted by name), otherwise null for someone with no groups.
 */
export function resolveSelectedGroup(groups, savedId) {
  if (!Array.isArray(groups) || groups.length === 0) return null
  return groups.find(g => g.id === savedId) ?? groups[0]
}

/**
 * The group for the header and tabs. On a game page, a game from one of the user's groups selects that
 * group; a game from a group they are not in shows no group (as before), so another group's name and
 * admin tabs never appear over it. Elsewhere it is the selected group.
 */
export function groupForRoute(groups, selected, gameGroupId) {
  if (gameGroupId == null) return selected
  return (Array.isArray(groups) ? groups.find(g => g.id === gameGroupId) : null) ?? null
}

/** Games in one group only. The server returns games from all of the user's groups. */
export function gamesInGroup(games, groupId) {
  return Array.isArray(games) && groupId ? games.filter(g => g.group_id === groupId) : []
}

/**
 * FR-002 phase 4: where to go after switching group in the header. Pages that belong to one game go back to
 * the Games list; Members stays; the Activity log stays only if you are an admin of the new group.
 * Profile and the info pages are not group pages, so they stay.
 */
export function routeAfterSwitch(route, newGroup, platformAdmin = false) {
  const name = route?.name
  if (name === 'members' || name === 'profile' || name === 'privacy' || name === 'faq') return route
  // FR-013 phase 5: platform admins can read any group's log, so they stay on it too.
  if (name === 'activity' && (newGroup?.role === 'admin' || (platformAdmin === true && newGroup))) return route
  // Phase 7: the platform console doesn't depend on the selected group.
  if ((name === 'platform' || name === 'platform-log') && platformAdmin === true) return route
  return { name: 'home' }
}

/** Games-list scope: 'group' (selected group) or 'all' (My games, every group). Only 'all' when in several groups. */
export function gamesForScope(games, scope, groupId, groupCount) {
  return scope === 'all' && groupCount > 1 ? (Array.isArray(games) ? games : []) : gamesInGroup(games, groupId)
}

/** My games ('all') is the default for members of several groups; everyone else sees their one group. */
export function defaultGamesScope(groupCount) { return groupCount > 1 ? 'all' : 'group' }

/** FR-013 phase 5: who sees the Activity log tab. Group admins for their group; platform admins for the selected group. */
export function canViewActivityLog(group, platformAdmin = false) {
  return !!group && (group.role === 'admin' || platformAdmin === true)
}
/** True when a platform admin reads a log as oversight (not as that group's admin): read-only and recorded. */
export function isPlatformLogView(group, platformAdmin = false) {
  return !!group && group.role !== 'admin' && platformAdmin === true
}

// FR-003: group-aware invites and game links.
/**
 * The note to show when opening a game link changes the group the app shows, or null when nothing changed for the user:
 * same group, only one group, a group they're not in (yet), or a group they've just joined from this link.
 */
export function linkSwitchNotice(groups, previousId, gameGroupId, justJoinedId = null) {
  if (!Array.isArray(groups) || groups.length < 2 || !gameGroupId || gameGroupId === previousId) return null
  if (gameGroupId === justJoinedId) return null
  const g = groups.find(x => x.id === gameGroupId)
  return g ? `Now showing ${g.name}, this game's group.` : null
}

/** Toast after redeeming a group invite. */
export function inviteWelcome(alreadyMember, groupName) {
  const name = groupName || 'the group'
  return alreadyMember ? `You're already in ${name}. Showing its games.` : `Welcome — you've joined ${name}.`
}

/** Toast after joining a game from a link to a group you weren't in. */
export function joinedFromLinkMessage(status, position, groupName) {
  const place = status === 'playing' ? `you're playing, #${position}` : `you're on the waitlist, #${position}`
  return groupName ? `You've joined ${groupName} — ${place}.` : `${place[0].toUpperCase()}${place.slice(1)}.`
}

// The This group / All my groups choice, also saved per user on this device so it lasts across visits.
export const GAMES_SCOPE_PREFIX = 'pickleme.gamesScope.'
export function gamesScopeKey(userId) { return GAMES_SCOPE_PREFIX + userId }

/** The saved scope, or null when nothing (or something unexpected) is stored, so the default applies. */
export function readGamesScope(raw) { return raw === 'group' || raw === 'all' ? raw : null }
