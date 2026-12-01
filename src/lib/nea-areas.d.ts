export interface NeaArea { name: string; latitude: number; longitude: number }
export interface RankedArea { name: string; km: number }
export type AreaMethod = 'boundary' | 'nearest' | 'override'
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number
export function rankAreas(areas: NeaArea[] | null | undefined, lat: number, lon: number): RankedArea[]
export function methodFor(ranked: RankedArea[], chosen: string): 'nearest' | 'override'
export function isCloseCall(ranked: RankedArea[]): boolean
