import { createRoot } from 'react-dom/client'
import { ActivityLog } from '../src/screens/ActivityLog'
import '../src/styles.css'
const q = new URLSearchParams(location.search)
const role = q.get('role') === 'organiser' ? 'organiser' : q.get('role') === 'player' ? 'player' : 'admin'
// ?platform=1 renders the log as a platform admin would see it (FR-013 phase 5).
createRoot(document.getElementById('root')!).render(<main className="page"><ActivityLog platformView={q.get('platform') === '1'} group={{
  id: '00000000-0000-4000-8000-000000000001', name: 'Test group', role, timezone: 'Asia/Singapore', default_capacity: 16,
}} /></main>)
