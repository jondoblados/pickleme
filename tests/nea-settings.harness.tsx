// FR-022 review harness: admin weather-source toggle and organiser area picker, with fictional data (no network).
// npm run dev, then open /pickleme/tests/nea-settings.harness.html
import { createRoot } from 'react-dom/client'
import '../src/styles.css'
import { api, type WeatherSource } from '../src/lib/api'
import { AreaPicker } from '../src/components/WeatherCard'
import { WeatherSourceCard } from '../src/screens/Members'
import { ToastProvider } from '../src/components/ui'

// Label points from the live two-hour feed (2026-12-01), trimmed to the eastern areas plus a few others.
const AREAS = [
  ['Bedok', 1.321, 103.924], ['Changi', 1.357, 103.987], ['Tampines', 1.345, 103.944], ['Pasir Ris', 1.37, 103.948],
  ['Paya Lebar', 1.358, 103.914], ['Pulau Ubin', 1.404, 103.96], ['City', 1.292, 103.844], ['Woodlands', 1.432, 103.786528],
].map(([name, latitude, longitude]) => ({ name: name as string, latitude: latitude as number, longitude: longitude as number }))
let source: WeatherSource = 'open_meteo'
Object.assign(api, {
  getWeatherSource: async () => source,
  setWeatherSource: async (_g: string, s: WeatherSource) => { await new Promise(r => setTimeout(r, 300)); source = s; return s },
  listNeaAreas: async () => AREAS,
  setWeatherVenueArea: async (_g: string, area: string, method: string) => ({ area, method }),
})
const venue = { address: '7 Changi Business Park Crescent, Singapore 486026', latitude: 1.334835, longitude: 103.966571 }

function App() {
  return (
    <ToastProvider>
      <main className="stack-lg" style={{ maxWidth: 720, margin: '24px auto', padding: '0 16px' }}>
        <h1 className="display">FR-022 settings (fixtures)</h1>
        <h2>A — Members page, admin: weather source</h2>
        <WeatherSourceCard groupId="g1" />
        <h2>B — Game page, organiser: first-time area choice</h2>
        <AreaPicker gameId="g" location="CBP1 L6 Multi-purpose Courts" venue={venue} onDone={() => {}} />
        <h2>C — Game page, organiser: changing an existing area</h2>
        <AreaPicker gameId="g" location="CBP1 L6 Multi-purpose Courts" venue={{ ...venue, area: 'Changi' }} onDone={() => {}} onCancel={() => {}} />
      </main>
    </ToastProvider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
