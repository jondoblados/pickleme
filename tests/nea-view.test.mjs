// FR-022: unit tests for the NEA/MSS card's view logic.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildNeaView, localDate, localHour, neaIcon, plainText, TWO_HR_STALE_MS } from '../src/lib/nea-view.js'

// Game Wed 2 Dec 2026, 7-9 pm SGT (11:00-13:00 UTC).
const S = '2026-12-02T11:00:00Z', E = '2026-12-02T13:00:00Z'
const at = s => new Date(s).toISOString()
const forecast = (over = {}) => ({
  provider: 'NEA/MSS',
  two_hour: { area: 'Tampines', forecast: 'Light Rain', valid_from: '2026-12-02T10:00:00Z', valid_to: '2026-12-02T12:00:00Z',
    valid_text: '6.00 pm to 8.00 pm', issued_at: '2026-12-02T09:36:00Z', fetched_at: '2026-12-02T09:38:00Z',
    covers_from: S, covers_to: '2026-12-02T12:00:00Z', covers_whole_game: false },
  twenty_four_hour: { forecast: 'Thundery Showers', temp_low: 24, temp_high: 34, valid_from: '2026-12-01T22:00:00Z',
    valid_to: '2026-12-02T22:00:00Z', issued_at: '2026-12-01T21:41:00Z', fetched_at: '2026-12-02T09:08:00Z', region: 'east',
    periods: [{ from: '2026-12-02T10:00:00Z', to: '2026-12-02T22:00:00Z', text: 'night', forecast: 'Partly Cloudy (Night)' }] },
  four_day: { date: '2026-12-02', forecast: 'Thundery Showers', summary: 'Afternoon thundery showers', temp_low: 24, temp_high: 34,
    issued_at: '2026-12-01T09:51:00Z', fetched_at: '2026-12-01T10:08:00Z' },
  ...over,
})
const resp = (now, over = {}) => ({
  source: 'nea', state: 'configured', can_manage: false, now: at(now), timezone: 'Asia/Singapore', location: 'CBP1',
  venue: { address: '7 Changi Business Park Crescent', latitude: 1.33, longitude: 103.97, area: 'Tampines', area_method: 'nearest' },
  game: { starts_at: S, ends_at: E, date: '2026-12-02' },
  active_from: '2026-11-30T16:00:00Z', active_until: '2026-12-02T16:00:00Z', last_attempt_at: at(now), last_attempt_failed: false,
  forecast: forecast(), ...over,
})

test('icons and labels for NEA vocabulary', () => {
  assert.equal(neaIcon('Thundery Showers'), 'thunder')
  assert.equal(neaIcon('Heavy Thundery Showers with Gusty Winds'), 'thunder')
  assert.equal(neaIcon('Passing Showers'), 'showers')
  assert.equal(neaIcon('Light Rain'), 'drizzle')
  assert.equal(neaIcon('Heavy Rain'), 'rain')
  assert.equal(neaIcon('Hazy'), 'fog')
  assert.equal(neaIcon('Partly Cloudy (Night)'), 'partly-night')
  assert.equal(neaIcon('Partly Cloudy (Day)', false), 'partly')
  assert.equal(neaIcon('Fair (Night)'), 'clear-night')
  assert.equal(neaIcon('Fair and Warm'), 'clear')
  assert.equal(neaIcon('Cloudy'), 'partly')
  assert.equal(neaIcon(null), 'partly')
  assert.equal(plainText('Partly Cloudy (Night)'), 'Partly Cloudy')
  assert.equal(localDate(Date.parse('2026-12-01T16:30:00Z'), 'Asia/Singapore'), '2026-12-02')
  assert.equal(localHour(Date.parse('2026-12-02T11:00:00Z'), 'Asia/Singapore'), 19)
})

test('non-NEA, setup and hidden states', () => {
  assert.equal(buildNeaView(null).kind, 'hidden')
  assert.equal(buildNeaView({ ...resp('2026-12-02T09:00:00Z'), source: 'open_meteo' }).kind, 'hidden')
  assert.equal(buildNeaView(resp('2026-12-02T09:00:00Z', { state: 'not_configured' })).kind, 'hidden')
  assert.equal(buildNeaView(resp('2026-12-02T09:00:00Z', { state: 'not_configured', can_manage: true })).kind, 'setup')
  assert.equal(buildNeaView(resp('2026-12-02T09:00:00Z', { state: 'area_not_set' })).kind, 'hidden')
  assert.equal(buildNeaView(resp('2026-12-02T09:00:00Z', { state: 'area_not_set', can_manage: true })).kind, 'area_setup')
  assert.equal(buildNeaView(resp('2026-12-02T09:00:00Z', { state: 'cancelled' })).kind, 'hidden')
  assert.equal(buildNeaView(resp('2026-12-02T16:00:00Z')).kind, 'hidden') // after active_until
})

test('before the window, and with nothing fetched', () => {
  const v = buildNeaView(resp('2026-11-30T10:00:00Z'))
  assert.equal(v.kind, 'not_yet'); assert.equal(v.availableFrom, '2026-11-30T16:00:00Z')
  assert.equal(buildNeaView(resp('2026-12-01T10:00:00Z', { forecast: null })).kind, 'pending')
  assert.equal(buildNeaView(resp('2026-12-01T10:00:00Z', { forecast: null, last_attempt_failed: true })).kind, 'unavailable')
})

test('day before: four-day outlook leads, two-hour time announced', () => {
  const v = buildNeaView(resp('2026-12-01T10:20:00Z', { forecast: forecast({ two_hour: null }) })) // 6:20 pm Tue
  assert.equal(v.kind, 'day_before')
  assert.equal(v.four.text, 'Thundery Showers'); assert.equal(v.four.tmax, 34)
  assert.equal(v.twoHourFrom, Date.parse(S) - 2 * 3600000)
  assert.equal(v.four.stale, false)
})

test('game day: two-hour covers part of the game, the rest comes from the 24-hour period', () => {
  const v = buildNeaView(resp('2026-12-02T09:40:00Z')) // 5:40 pm Wed
  assert.equal(v.kind, 'game_day')
  assert.equal(v.two.text, 'Light Rain'); assert.equal(v.two.coversWholeGame, false)
  assert.deepEqual(v.uncovered, { from: Date.parse('2026-12-02T12:00:00Z'), to: Date.parse(E) })
  assert.equal(v.day.periods.length, 1); assert.equal(v.day.periods[0].text, 'Partly Cloudy'); assert.equal(v.day.region, 'east')
  assert.equal(v.started, false); assert.equal(v.two.stale, false)
})

test('game day: a whole-game two-hour forecast has no uncovered part', () => {
  const v = buildNeaView(resp('2026-12-02T10:40:00Z', { forecast: forecast({ two_hour: { ...forecast().two_hour,
    valid_from: '2026-12-02T10:30:00Z', valid_to: '2026-12-02T13:30:00Z', covers_to: E, covers_whole_game: true } }) }))
  assert.equal(v.uncovered, null)
})

test('game day morning: no two-hour yet, time it appears is given', () => {
  const v = buildNeaView(resp('2026-12-02T01:00:00Z', { forecast: forecast({ two_hour: null }) })) // 9 am
  assert.equal(v.kind, 'game_day'); assert.equal(v.two, null)
  assert.equal(v.twoHourFrom, Date.parse(S) - 2 * 3600000)
})

test('stale two-hour forecast is flagged', () => {
  const now = Date.parse('2026-12-02T09:38:00Z') + TWO_HR_STALE_MS + 60000
  assert.equal(buildNeaView(resp(new Date(now).toISOString())).two.stale, true)
})

test('periods outside the game are dropped', () => {
  const f = forecast(); f.twenty_four_hour.periods = [
    { from: '2026-12-01T22:00:00Z', to: '2026-12-02T10:00:00Z', forecast: 'Cloudy' }, ...f.twenty_four_hour.periods]
  const v = buildNeaView(resp('2026-12-02T09:40:00Z', { forecast: f }))
  assert.deepEqual(v.day.periods.map(p => p.text), ['Partly Cloudy'])
})
