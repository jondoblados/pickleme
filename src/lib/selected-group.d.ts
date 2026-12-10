export const SELECTED_GROUP_PREFIX: string
export function selectedGroupKey(userId: string): string
export function readSelectedGroup(raw: string | null | undefined): string | null
export function resolveSelectedGroup<G extends { id: string }>(groups: G[] | null | undefined, savedId: string | null): G | null
export function groupForRoute<G extends { id: string }>(groups: G[] | null | undefined, selected: G | null, gameGroupId: string | null | undefined): G | null
export function gamesInGroup<T extends { group_id: string }>(games: T[] | null | undefined, groupId: string | null | undefined): T[]
