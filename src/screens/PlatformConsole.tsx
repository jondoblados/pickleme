// Multiple groups, phase 7 (FR-023): the platform console. Platform admins see every group and can open any group's
// Activity log. Opening a log they don't administer is read-only and recorded in that group's log (phase 5).
import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { friendlyError } from '../lib/errors'
import type { Route } from '../lib/route'
import { Notice, Spinner } from '../components/ui'
import { ActivityLog } from './ActivityLog'
import { adminLine, consoleLogGroup, countsLine, filterGroups, isOversight, roleLabel, shortDate,
  type PlatformGroup } from '../lib/platform-console.js'

function useGroups() {
  const [groups, setGroups] = useState<PlatformGroup[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    setError(null)
    try { setGroups(await api.listPlatformGroups()) }
    catch (e) { setError((e as { message?: string })?.message === 'forbidden' ? 'Only platform admins can open the platform console.' : friendlyError(e)) }
  }, [])
  useEffect(() => { void load() }, [load])
  return { groups, error, load }
}

export function PlatformConsole({ go, onOpenGroup }: { go: (r: Route) => void; onOpenGroup: (id: string) => void }) {
  const { groups, error, load } = useGroups()
  const [query, setQuery] = useState('')
  const shown = filterGroups(groups, query)
  return <section className="stack-lg platform-console">
    <header className="stack-sm"><div className="row wrap"><h1 className="display">Platform console</h1><span className="badge">Platform admins only</span></div>
      <p className="small muted">Every group on PickleMe. Opening a group's Activity log you don't administer is read-only and
        recorded in that group's log.</p></header>
    <div className="row wrap"><button className="btn btn-primary" onClick={() => go({ name: 'new-group' })}>Create a group</button></div>
    {error && <Notice tone="error">{error} <button className="link" onClick={load}>Try again</button></Notice>}
    {!groups && !error && <div className="center"><Spinner /></div>}
    {groups && <>
      {groups.length > 4 && <label className="field"><span>Find a group</span>
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Group name" /></label>}
      <p className="small muted" aria-live="polite">{query ? `${shown.length} of ${groups.length} groups` : `${groups.length} ${groups.length === 1 ? 'group' : 'groups'}`}</p>
      <ul className="console-list stack">
        {shown.map(g => <li key={g.id} className="card stack-sm console-group">
          <div className="row between wrap"><h2>{g.name}</h2>
            <span className={`chip ${g.my_role ? 'chip-group' : 'chip-none'}`}>{roleLabel(g.my_role)}</span></div>
          <p className={`small${!g.admins.length && !g.admin_pending ? ' field-error' : ''}`}>{adminLine(g)}</p>
          <p className="small muted">{countsLine(g)}</p>
          <p className="small muted">Created {shortDate(g.created_at, g.timezone)} · Last active {shortDate(g.last_activity_at, g.timezone)}</p>
          <div className="row wrap">
            <button className="btn btn-sm" onClick={() => go({ name: 'platform-log', groupId: g.id })}>Activity log</button>
            {g.my_role && <button className="btn btn-ghost btn-sm" onClick={() => onOpenGroup(g.id)}>Switch to this group</button>}
          </div>
        </li>)}
      </ul>
      {query && !shown.length && <p className="small muted">No group matches “{query.trim()}”.</p>}
    </>}
  </section>
}

export function PlatformGroupLog({ groupId, go }: { groupId: string; go: (r: Route) => void }) {
  const { groups, error } = useGroups()
  const g = groups?.find(x => x.id === groupId)
  return <section className="stack">
    <button className="link back" onClick={() => go({ name: 'platform' })}>← Platform console</button>
    {error && <Notice tone="error">{error}</Notice>}
    {!groups && !error && <div className="center"><Spinner /></div>}
    {groups && !g && <Notice tone="error">This group no longer exists.</Notice>}
    {g && <ActivityLog key={g.id} group={consoleLogGroup(g)} platformView={isOversight(g)} />}
  </section>
}
