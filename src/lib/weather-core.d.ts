export interface WeatherHour { t: string; temp: number | null; code: number | null; pop: number | null; rain: number | null; wind: number | null; day: number | null }
export interface WeatherResponse {
  /** FR-022: the group's selected source. Missing on responses from before FR-022. */
  source?: 'open_meteo' | 'nea'
  /** 'area_not_set' is NEA only: the venue is confirmed but has no NEA forecast area yet. */
  state: 'no_location' | 'not_configured' | 'configured' | 'cancelled' | 'area_not_set'
  can_manage: boolean; now: string; timezone?: string; location?: string
  venue?: { address: string; latitude: number; longitude: number
    /** FR-022, NEA only. */
    area?: string | null; area_method?: 'boundary' | 'nearest' | 'override' | null }
  game?: { starts_at: string; ends_at: string; date: string; day_start: string }
  active_from?: string; active_until?: string; last_attempt_at?: string | null; last_attempt_failed?: boolean
  forecast?: null | { provider: string; fetched_at: string; grid: { latitude: number; longitude: number }
    hours: WeatherHour[]; day: null | { date: string; code: number | null; tmax: number | null; tmin: number | null; pop_max: number | null; rain_sum: number | null } }
    | NeaForecast
}
/** FR-022: forecast block returned when the group's source is 'nea'. */
export interface NeaForecast {
  provider: 'NEA/MSS'
  two_hour: null | { area: string; forecast: string; valid_from: string; valid_to: string; valid_text: string
    issued_at: string; fetched_at: string; covers_from: string; covers_to: string; covers_whole_game: boolean }
  twenty_four_hour: null | { forecast: string; temp_low: number; temp_high: number; humidity_low: number; humidity_high: number
    wind: unknown; valid_from: string; valid_to: string; issued_at: string; fetched_at: string; region: string | null
    periods: { from: string; to: string; text: string; forecast: string | null }[] }
  four_day: null | { date: string; forecast: string; summary: string | null; temp_low: number; temp_high: number
    wind: unknown; issued_at: string; fetched_at: string }
}
export interface Interval { start: number; end: number; temp: number | null; code: number | null; day: 0 | 1; wind: number | null; pop: number | null; rain: number | null }
export interface Slot extends Interval { inGame: boolean; isNow: boolean }
export interface Summary { code: number | null; day: number; tmin: number | null; tmax: number | null; popMax: number | null; thunder: boolean }
export interface Part extends Summary { label: string; from: number; to: number; hasGame: boolean; complete: boolean }
interface Base { venue: NonNullable<WeatherResponse['venue']>; location: string; canManage: boolean; timezone: string }
interface Meta extends Base { fetchedAt: string; stale: boolean; provider: string; grid: { latitude: number; longitude: number }; lastAttemptFailed: boolean }
export type WeatherView =
  | { kind: 'hidden' }
  | { kind: 'setup'; location: string }
  | ({ kind: 'not_yet'; availableFrom: string } & Base)
  | ({ kind: 'pending' } & Base)
  | ({ kind: 'unavailable' } & Base)
  | ({ kind: 'day_before'; date: string; complete: boolean; parts: Part[]; game: Summary
      daily: null | { code: number | null; tmin: number | null; tmax: number | null; popMax: number | null; rainSum: number | null } } & Meta)
  | ({ kind: 'game_day'; window: { from: number; to: number }; slots: Slot[]; complete: boolean; game: Summary; gameStart: number; gameEnd: number } & Meta)
export const STALE_AFTER_MS: number
export function conditionFor(code: number | null, isDay?: number | null): { key: string; label: string }
export function severity(code: number | null | undefined): number
export function hourIntervals(hours: WeatherHour[] | null | undefined): Interval[]
export function gameWindow(startsAt: string, endsAt: string): { from: number; to: number }
export function buildWeatherView(resp: WeatherResponse | null | undefined): WeatherView
