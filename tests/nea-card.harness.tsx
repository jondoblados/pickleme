// FR-022 review harness: every NEA/MSS weather-card state from fictional fixtures (no network).
// npm run dev, then open /pickleme/tests/nea-card.harness.html
import { createRoot } from 'react-dom/client'
import '../src/styles.css'
import { NeaWeatherPanel } from '../src/components/NeaWeatherPanel'
import { buildNeaView } from '../src/lib/nea-view.js'
import type { WeatherResponse } from '../src/lib/weather-core.js'

// Fictional game: Wed 2 Dec 2026, 7-9 pm SGT. Forecast text follows NEA's vocabulary.
const S = '2026-12-02T11:00:00Z', E = '2026-12-02T13:00:00Z'
const two = { area: 'Tampines', forecast: 'Light Rain', valid_from: '2026-12-02T10:00:00Z', valid_to: '2026-12-02T12:00:00Z',
  valid_text: '6.00 pm to 8.00 pm', issued_at: '2026-12-02T09:36:00Z', fetched_at: '2026-12-02T09:38:00Z',
  covers_from: S, covers_to: '2026-12-02T12:00:00Z', covers_whole_game: false }
const day = { forecast: 'Thundery Showers', temp_low: 24, temp_high: 34, humidity_low: 60, humidity_high: 95, wind: null,
  valid_from: '2026-12-01T22:00:00Z', valid_to: '2026-12-02T22:00:00Z', issued_at: '2026-12-01T21:41:00Z',
  fetched_at: '2026-12-02T09:08:00Z', region: 'east',
  periods: [{ from: '2026-12-02T10:00:00Z', to: '2026-12-02T22:00:00Z', text: '6 pm to 6 am', forecast: 'Partly Cloudy (Night)' }] }
const four = { date: '2026-12-02', forecast: 'Thundery Showers', summary: 'Afternoon thundery showers', temp_low: 24, temp_high: 34,
  wind: null, issued_at: '2026-12-01T09:51:00Z', fetched_at: '2026-12-01T10:08:00Z' }
const r = (now: string, f: Partial<{ two_hour: unknown; twenty_four_hour: unknown; four_day: unknown }> | null, over: Partial<WeatherResponse> = {}) => ({
  source: 'nea', state: 'configured', can_manage: true, now, timezone: 'Asia/Singapore', location: 'CBP1 L6 Multi-purpose Courts',
  venue: { address: '7 Changi Business Park Crescent, Singapore 486026', latitude: 1.334835, longitude: 103.966571, area: 'Tampines', area_method: 'nearest' },
  game: { starts_at: S, ends_at: E, date: '2026-12-02' },
  active_from: '2026-11-30T16:00:00Z', active_until: '2026-12-02T16:00:00Z', last_attempt_at: now, last_attempt_failed: false,
  forecast: f === null ? null : { provider: 'NEA/MSS', two_hour: null, twenty_four_hour: null, four_day: null, ...f },
  ...over,
}) as unknown as WeatherResponse

const states: [string, WeatherResponse][] = [
  ['A — Day before (Tue 1 Dec, 6:20 pm): four-day outlook', r('2026-12-01T10:20:00Z', { four_day: four })],
  ['B — Game day (Wed 2 Dec, 5:40 pm): two-hour covers 7–8 pm, 24-hour for the rest', r('2026-12-02T09:40:00Z', { two_hour: two, twenty_four_hour: day, four_day: four })],
  ['C — Game day (6:40 pm): two-hour covers the whole game', r('2026-12-02T10:40:00Z', { two_hour: { ...two, forecast: 'Cloudy',
    valid_from: '2026-12-02T10:30:00Z', valid_to: '2026-12-02T12:30:00Z', valid_text: '6.30 pm to 8.30 pm', covers_to: '2026-12-02T12:30:00Z',
    issued_at: '2026-12-02T10:36:00Z', fetched_at: '2026-12-02T10:38:00Z' }, twenty_four_hour: day })],
  ['D — Game day morning (9:00 am): no two-hour forecast for the game yet', r('2026-12-02T01:00:00Z', { twenty_four_hour: day, four_day: four })],
  ['E — Game day (6:40 pm): two-hour forecast out of date', r('2026-12-02T10:40:00Z', { two_hour: { ...two, fetched_at: '2026-12-02T09:08:00Z' }, twenty_four_hour: day })],
  ['F — Before the window (Mon 30 Nov)', r('2026-11-30T05:00:00Z', null)],
  ['G — In the window, nothing fetched yet', r('2026-12-01T10:20:00Z', null)],
]
function App() {
  return (
    <main className="stack-lg" style={{ maxWidth: 720, margin: '24px auto', padding: '0 16px' }}>
      <h1 className="display">FR-022 NEA/MSS weather card (fixtures)</h1>
      {states.map(([label, resp]) => {
        const v = buildNeaView(resp)
        return <div key={label} className="stack"><h2>{label}</h2>
          {v.kind === 'hidden' || v.kind === 'setup' || v.kind === 'area_setup' ? <p>({v.kind})</p>
            : <NeaWeatherPanel view={v} onEditArea={() => {}} onEditVenue={() => {}} />}</div>
      })}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
