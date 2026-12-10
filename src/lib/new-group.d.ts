export const GROUP_NAME_MAX: number
export const CAPACITY_MIN: number
export const CAPACITY_MAX: number
export const DEFAULT_TIMEZONE: string
export const DEFAULT_CAPACITY: number
export type AdminMode = 'self' | 'other'
export interface NewGroupInput { name: string; timezone: string; capacity: number | string; adminMode: AdminMode; adminEmail: string }
export interface NewGroupValue { name: string; timezone: string; capacity: number; adminEmail: string | null }
export type NewGroupErrors = Partial<Record<'name' | 'timezone' | 'capacity' | 'adminEmail', string>>
export function normaliseGroupName(s: string | null | undefined): string
export function timezoneOptions(list?: string[]): string[]
export function validateNewGroup(input: NewGroupInput, existingNames?: string[]): { ok: boolean; errors: NewGroupErrors; value: NewGroupValue | null }
export interface CreatedGroup { id: string; name: string; timezone: string; default_capacity: number
  admin_status: 'self' | 'assigned' | 'pending'; admin_user_id?: string; pending_admin?: string }
export function createdGroupOutcome(result: CreatedGroup | null | undefined): { open: boolean; title: string; detail: string }
