export interface PlatformGroup {
  id: string; name: string; timezone: string; created_at: string
  member_count: number; admins: string[]; admin_pending: boolean
  upcoming_games: number; last_activity_at: string | null
  my_role: 'admin' | 'organiser' | 'player' | null
}
export function filterGroups<T extends { name: string }>(groups: T[] | null | undefined, query: string | null | undefined): T[]
export function roleLabel(role: string | null | undefined): string
export function adminLine(g: Pick<PlatformGroup, 'admins' | 'admin_pending'>): string
export function countsLine(g: Pick<PlatformGroup, 'member_count' | 'upcoming_games'>): string
export function shortDate(iso: string | null | undefined, timeZone?: string): string
export function consoleLogGroup(g: PlatformGroup): { id: string; name: string; timezone: string; role: 'admin' | 'organiser' | 'player'; default_capacity: number }
export function isOversight(g: Pick<PlatformGroup, 'my_role'> | null | undefined): boolean
