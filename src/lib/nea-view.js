// FR-022: decides what the NEA/MSS weather card shows. Pure (no DOM or network); times come from the
// server's clock (resp.now). The card never stretches one forecast across the whole game and never
// shows hourly rain chances: NEA forecasts are issued for areas and periods, not hours.

const MIN = 60000, HOUR = 60 * MIN
/** A two-hour forecast is normally reissued every 30 minutes; older than this and the card says so. */
export const TWO_HR_STALE_MS = 75 * MIN
/** The 24-hour and four-day outlooks update every 6 and 12 hours. */
export const OUTLOOK_STALE_MS = 13 * HOUR

/** NEA forecast text -> icon key (see WeatherIcon). Unknown text falls back to the cloud icon. */
export function neaIcon(text, isDay = true) {
  const t = String(text ?? '').toLowerCase()
  if (/thunder/.test(t)) return 'thunder'
  if (/shower/.test(t)) return 'showers'
  if (/light rain|drizzle/.test(t)) return 'drizzle'
  if (/rain/.test(t)) return 'rain'
  if (/mist|fog|haz/.test(t)) return 'fog'
  if (/\(night\)/.test(t)) isDay = false
  else if (/\(day\)/.test(t)) isDay = true
  if (/partly cloudy/.test(t)) return isDay ? 'partly' : 'partly-night'
  if (/fair|sunny|clear/.test(t)) return isDay ? 'clear' : 'clear-night'
  return 'partly'
}

/** NEA labels like "Partly Cloudy (Night)" read better without the suffix next to a time range. */
export const plainText = text => String(text ?? '').replace(/\s*\((day|night)\)\s*$/i, '').trim()

/** Calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function localDate(ms, tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms))
}

/** Hour of day (0-23) of an instant in a time zone. */
export function localHour(ms, tz) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(new Date(ms))) % 24
}

const ms = v => (v == null ? NaN : Date.parse(v))
const n = v => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))

/**
 * kinds: hidden | setup | area_setup | not_yet | pending | unavailable | day_before | game_day
 * 'setup' and 'area_setup' are for organisers only; players get 'hidden' instead.
 */
export function buildNeaView(resp) {
  if (!resp || resp.source !== 'nea') return { kind: 'hidden' }
  if (resp.state === 'not_configured') return resp.can_manage ? { kind: 'setup', location: resp.location } : { kind: 'hidden' }
  if (resp.state === 'area_not_set') return resp.can_manage ? { kind: 'area_setup', location: resp.location } : { kind: 'hidden' }
  if (resp.state !== 'configured' || !resp.venue || !resp.game) return { kind: 'hidden' }

  const now = ms(resp.now), tz = resp.timezone || 'Asia/Singapore'
  const gameStart = ms(resp.game.starts_at), gameEnd = ms(resp.game.ends_at)
  const base = { venue: resp.venue, area: resp.venue.area, location: resp.location, canManage: !!resp.can_manage,
    timezone: tz, gameStart, gameEnd, gameDate: resp.game.date }
  if (now >= ms(resp.active_until)) return { kind: 'hidden' }
  if (now < ms(resp.active_from)) return { kind: 'not_yet', ...base, availableFrom: resp.active_from }

  const f = resp.forecast
  const lastAttemptFailed = !!resp.last_attempt_failed
  if (!f) return { kind: lastAttemptFailed ? 'unavailable' : 'pending', ...base }

  const four = f.four_day ? {
    text: plainText(f.four_day.forecast), raw: f.four_day.forecast, summary: f.four_day.summary ?? null,
    tmin: n(f.four_day.temp_low), tmax: n(f.four_day.temp_high),
    issuedAt: f.four_day.issued_at, fetchedAt: f.four_day.fetched_at,
    stale: now - ms(f.four_day.fetched_at) > OUTLOOK_STALE_MS,
  } : null
  const day = f.twenty_four_hour ? {
    text: plainText(f.twenty_four_hour.forecast), raw: f.twenty_four_hour.forecast,
    tmin: n(f.twenty_four_hour.temp_low), tmax: n(f.twenty_four_hour.temp_high),
    region: f.twenty_four_hour.region ?? null,
    validFrom: ms(f.twenty_four_hour.valid_from), validTo: ms(f.twenty_four_hour.valid_to),
    issuedAt: f.twenty_four_hour.issued_at, fetchedAt: f.twenty_four_hour.fetched_at,
    stale: now - ms(f.twenty_four_hour.fetched_at) > OUTLOOK_STALE_MS,
    periods: (f.twenty_four_hour.periods ?? [])
      .map(p => ({ from: ms(p.from), to: ms(p.to), text: plainText(p.forecast), raw: p.forecast }))
      .filter(p => p.raw && p.from < gameEnd && p.to > gameStart),
  } : null
  const two = f.two_hour && f.two_hour.forecast ? {
    area: f.two_hour.area, text: f.two_hour.forecast,
    validFrom: ms(f.two_hour.valid_from), validTo: ms(f.two_hour.valid_to),
    coversFrom: ms(f.two_hour.covers_from), coversTo: ms(f.two_hour.covers_to),
    coversWholeGame: !!f.two_hour.covers_whole_game,
    issuedAt: f.two_hour.issued_at, fetchedAt: f.two_hour.fetched_at,
    stale: now - ms(f.two_hour.fetched_at) > TWO_HR_STALE_MS,
  } : null
  const meta = { ...base, lastAttemptFailed }

  // Before the game date (group time zone): the four-day outlook for the game date.
  if (localDate(now, tz) < resp.game.date) {
    if (!four && !day) return { kind: lastAttemptFailed ? 'unavailable' : 'pending', ...base }
    return { kind: 'day_before', ...meta, four, day, twoHourFrom: gameStart - 2 * HOUR }
  }

  // Game day. The two-hour forecast leads when it overlaps the game; the rest of the game is covered
  // by the 24-hour regional periods, shown separately.
  if (!two && !day && !four) return { kind: lastAttemptFailed ? 'unavailable' : 'pending', ...base }
  const started = now >= gameStart, ended = now >= gameEnd
  const uncovered = two && !two.coversWholeGame
    ? { from: two.coversTo < gameEnd ? two.coversTo : gameStart, to: two.coversTo < gameEnd ? gameEnd : two.coversFrom }
    : null
  return { kind: 'game_day', ...meta, two, day, four, started, ended, uncovered,
    twoHourFrom: two ? null : Math.max(now, gameStart - 2 * HOUR) }
}
