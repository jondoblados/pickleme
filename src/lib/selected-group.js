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
