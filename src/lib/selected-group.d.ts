export const SELECTED_GROUP_PREFIX: string
export function selectedGroupKey(userId: string): string
export function readSelectedGroup(raw: string | null | undefined): string | null
export function resolveSelectedGroup<G extends { id: string }>(groups: G[] | null | undefined, savedId: string | null): G | null
export function groupForRoute<G extends { id: string }>(groups: G[] | null | undefined, selected: G | null, gameGroupId: string | null | undefined): G | null
export function gamesInGroup<T extends { group_id: string }>(games: T[] | null | undefined, groupId: string | null | undefined): T[]
export function routeAfterSwitch<R extends { name: string }>(route: R | null | undefined, newGroup: { role: string } | null | undefined, platformAdmin?: boolean | null): R | { name: 'home' }
export type GamesScope = 'group' | 'all'
export function defaultGamesScope(groupCount: number): GamesScope
export function gamesForScope<T extends { group_id: string }>(games: T[] | null | undefined, scope: GamesScope, groupId: string | null | undefined, groupCount: number): T[]
export function canViewActivityLog(group: { role: string } | null | undefined, platformAdmin?: boolean | null): boolean
export function isPlatformLogView(group: { role: string } | null | undefined, platformAdmin?: boolean | null): boolean
export function linkSwitchNotice(groups: { id: string; name: string }[] | null | undefined, previousId: string | null | undefined, gameGroupId: string | null | undefined, justJoinedId?: string | null): string | null
export function inviteWelcome(alreadyMember: boolean, groupName: string | null | undefined): string
export function joinedFromLinkMessage(status: string, position: number, groupName: string | null | undefined): string
export const GAMES_SCOPE_PREFIX: string
export function gamesScopeKey(userId: string): string
export function readGamesScope(raw: string | null | undefined): GamesScope | null
