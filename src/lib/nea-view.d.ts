import type { WeatherResponse } from './weather-core.js'
export const TWO_HR_STALE_MS: number
export const OUTLOOK_STALE_MS: number
export function neaIcon(text: string | null | undefined, isDay?: boolean): string
export function plainText(text: string | null | undefined): string
export function localHour(ms: number, tz: string): number
export function localDate(ms: number, tz: string): string
interface Base { venue: NonNullable<WeatherResponse['venue']>; area?: string | null; location?: string; canManage: boolean
  timezone: string; gameStart: number; gameEnd: number; gameDate: string }
export interface NeaFour { text: string; raw: string; summary: string | null; tmin: number | null; tmax: number | null; issuedAt: string; fetchedAt: string; stale: boolean }
export interface NeaPeriod { from: number; to: number; text: string; raw: string }
export interface NeaDay { text: string; raw: string; tmin: number | null; tmax: number | null; region: string | null
  validFrom: number; validTo: number; issuedAt: string; fetchedAt: string; stale: boolean; periods: NeaPeriod[] }
export interface NeaTwo { area: string; text: string; validFrom: number; validTo: number; coversFrom: number; coversTo: number
  coversWholeGame: boolean; issuedAt: string; fetchedAt: string; stale: boolean }
export type NeaView =
  | { kind: 'hidden' }
  | { kind: 'setup'; location?: string }
  | { kind: 'area_setup'; location?: string }
  | ({ kind: 'not_yet'; availableFrom: string } & Base)
  | ({ kind: 'pending' } & Base)
  | ({ kind: 'unavailable' } & Base)
  | ({ kind: 'day_before'; four: NeaFour | null; day: NeaDay | null; twoHourFrom: number; lastAttemptFailed: boolean } & Base)
  | ({ kind: 'game_day'; two: NeaTwo | null; day: NeaDay | null; four: NeaFour | null; started: boolean; ended: boolean
      uncovered: { from: number; to: number } | null; twoHourFrom: number | null; lastAttemptFailed: boolean } & Base)
export function buildNeaView(resp: WeatherResponse | null | undefined): NeaView
