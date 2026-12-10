// FR-002 phase 4 review harness: the real header and Games list with fictional fixtures (API calls are stubbed; no network).
// npm run dev, then open /pickleme/tests/switcher.harness.html?view=single|multi|all
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import '../src/styles.css'
import { api, type GameSummary, type Me } from '../src/lib/api'
import { ToastProvider } from '../src/components/ui'
import { Home } from '../src/screens/Home'
import { Shell } from '../src/App'
import type { Route } from '../src/lib/route'
import { defaultGamesScope, type GamesScope } from '../src/lib/selected-group.js'

const tz = 'Asia/Singapore'
const groups: Me['groups'] = [
  { id: 'g1', name: 'SCB Pickleball Club', role: 'admin', timezone: tz, default_capacity: 16 },
  { id: 'g2', name: 'Tampines Weekend Dinkers', role: 'player', timezone: tz, default_capacity: 12 },
]
const day = (iso: string, h = 11) => `${iso}T${String(h).padStart(2, '0')}:00:00.000Z`
const game = (id: string, g: Me['groups'][number], date: string, title: string, playing: number, cap: number, me: GameSummary['me']): GameSummary => ({
  id, group_id: g.id, group_name: g.name, timezone: tz, title, starts_at: day(date), ends_at: day(date, 13),
  location: g.id === 'g1' ? 'SCB Courts 1–2' : 'Tampines Hub, Court 5', capacity: cap, status: 'open',
  playing, waitlist: 0, me, visibility: 'now', visible_from: null, fee: null })
const games = [
  game('a', groups[0], '2027-01-05', 'Tuesday Socials', 12, 16, { status: 'playing', position: 3 } as GameSummary['me']),
  game('b', groups[1], '2027-01-09', 'Saturday Morning Doubles', 8, 12, { status: null } as GameSummary['me']),
  game('c', groups[0], '2027-01-12', 'Tuesday Socials', 4, 16, { status: null } as GameSummary['me']),
]
Object.assign(api, { listGames: async (past: boolean) => past ? [] : games })

function Harness() {
  const view = new URLSearchParams(location.search).get('view') ?? 'multi'
  const mine = view === 'single' ? groups.slice(0, 1) : groups
  const me: Me = { user_id: 'u1', display_name: 'Jon', groups: mine }
  const [gid, setGid] = useState('g1')
  const [route, setRoute] = useState<Route>({ name: 'home' })
  const [scope, setScope] = useState<GamesScope|null>(null)
  const group = mine.find(g => g.id === gid) ?? mine[0]
  return <Shell me={me} group={group} go={setRoute} signOut={() => {}} route={route} organiser={group.role !== 'player'}
    onSwitchGroup={id => { setGid(id); setScope('group') }}>
    <Home key={group.id + view} group={group} groupCount={mine.length} scope={scope ?? defaultGamesScope(mine.length)} onScope={setScope} go={() => {}} />
  </Shell>
}
createRoot(document.getElementById('root')!).render(<ToastProvider><Harness /></ToastProvider>)
