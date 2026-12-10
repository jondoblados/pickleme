// FR-001 UI review harness: the real header, Create group form and Profile card with fictional data (API calls are stubbed; no network).
// npm run dev, then open /pickleme/tests/new-group.harness.html?view=form|profile
// Stubbed create_group: a name containing "taken" fails as a duplicate; an email containing "new" is a pending admin.
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import '../src/styles.css'
import { api, type Me } from '../src/lib/api'
import { ToastProvider, Notice } from '../src/components/ui'
import { Shell } from '../src/App'
import { NewGroup, PlatformAdminCard } from '../src/screens/NewGroup'
import type { Route } from '../src/lib/route'
import type { CreatedGroup } from '../src/lib/new-group.js'

const tz = 'Asia/Singapore'
const me: Me = { user_id: 'u1', display_name: 'Jon', groups: [{ id: 'g1', name: 'SCB Pickleball Club', role: 'admin', timezone: tz, default_capacity: 16 }] }
const mask = (e: string) => e[0] + '***' + e.slice(e.indexOf('@'))
Object.assign(api, {
  createGroup: async (g: { name: string; timezone: string; capacity: number; adminEmail: string | null }): Promise<CreatedGroup> => {
    await new Promise(r => setTimeout(r, 300))
    if (/taken/i.test(g.name)) throw { message: 'group_name_taken' }
    const base = { id: 'g-new', name: g.name, timezone: g.timezone, default_capacity: g.capacity }
    if (!g.adminEmail) return { ...base, admin_status: 'self', admin_user_id: 'u1' }
    if (/new/.test(g.adminEmail)) return { ...base, admin_status: 'pending', pending_admin: mask(g.adminEmail) }
    return { ...base, admin_status: 'assigned', admin_user_id: 'u2' }
  },
})

function Harness() {
  const view = new URLSearchParams(location.search).get('view') ?? 'form'
  const [route, setRoute] = useState<Route>(view === 'profile' ? { name: 'profile' } : { name: 'new-group' })
  const [opened, setOpened] = useState<string | null>(null)
  return <Shell me={me} group={me.groups[0]} go={setRoute} signOut={() => {}} route={route} organiser>
    {opened && <Notice tone="ok">Would open {opened} on Members & invites.</Notice>}
    {route.name === 'new-group'
      ? <NewGroup existingNames={me.groups.map(g => g.name)} onDone={() => setRoute({ name: 'profile' })}
          onOpenGroup={g => { setOpened(g.name); setRoute({ name: 'profile' }) }} />
      : <section className="stack"><h1 className="display">Your profile</h1>
          <PlatformAdminCard onCreate={() => setRoute({ name: 'new-group' })} /></section>}
  </Shell>
}
createRoot(document.getElementById('root')!).render(<ToastProvider><Harness /></ToastProvider>)
