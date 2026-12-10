import { useCallback, useEffect, useState } from 'react'
import { api, isOrganiser, type GameSummary, type Me } from '../lib/api'
import { friendlyError } from '../lib/errors'
import type { Route } from '../lib/route'
import { fmtRange, fmtShortDay, fmtTime } from '../lib/time'
import { costLine } from '../lib/fees.js'
import { Notice } from '../components/ui'
import { gamesForScope, type GamesScope } from '../lib/selected-group.js'
import { StatusChip } from '../components/StatusChip'

export function Home({ group, groupCount, scope = 'group', onScope, go }: {
  group: Me['groups'][number]; groupCount: number; scope?: GamesScope; onScope?: (s: GamesScope) => void; go: (r: Route) => void
}) {
  const [past, setPast] = useState(false)
  // FR-002 phase 4: 'all' is My games, every group's games labelled by group. Offered only when in several groups.
  const setScope = (s: GamesScope) => onScope?.(s)
  const all = scope === 'all' && groupCount > 1
  const [games, setGames] = useState<GameSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    // FR-002: the server returns games from all of your groups; show only this group's.
    try { const g = gamesForScope(await api.listGames(past), scope, group.id, groupCount); setGames(past ? g.reverse() : g); setError(null) }
    catch (e) { setError(friendlyError(e)) }
  }, [past, scope, group.id, groupCount])

  useEffect(() => { setGames(null); load() }, [load])
  useEffect(() => {
    const onFocus = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onFocus)
    return () => document.removeEventListener('visibilitychange', onFocus)
  }, [load])

  return (
    <section className="stack-lg">
      <div className="section-head">
        <div>
          <h1 className="display">{all ? (past ? 'My past games' : 'My games') : past ? 'Past games' : 'Upcoming games'}</h1>
          <p className="muted">{all ? 'All your groups' : group.name}</p>
        </div>
        {!all && isOrganiser(group.role) && !past && <button className="btn btn-primary" onClick={() => go({ name: 'new-game' })}>New game</button>}
      </div>

      {groupCount > 1 && <div className="scope-toggle" role="group" aria-label="Which games to show">
        <button className={!all ? 'is-selected' : ''} aria-pressed={!all} onClick={() => setScope('group')}>This group</button>
        <button className={all ? 'is-selected' : ''} aria-pressed={all} onClick={() => setScope('all')}>All my groups</button>
      </div>}
      {error && <Notice tone="error">{error} <button className="link" onClick={load}>Retry</button></Notice>}
      {!games && !error && <div className="skeleton-list">{[0, 1, 2].map(i => <div key={i} className="skeleton-card" />)}</div>}
      {games && games.length === 0 && (
        <div className="empty card">
          <h2>{past ? 'No past games yet' : 'No games scheduled'}</h2>
          <p className="muted">{past ? 'Games from the last 60 days will appear here.'
            : all ? 'When an organiser in any of your groups posts a game, it will show up here.'
            : isOrganiser(group.role) ? 'Create the next game, then share its link in WhatsApp.' : 'When an organiser posts the next game, it will show up here.'}</p>
        </div>
      )}
      {games && games.length > 0 && (
        <ul className="game-list">
          {games.map(g => {
            const full = g.playing >= g.capacity
            const cost = g.status !== 'cancelled' ? costLine(g.fee ?? null, { short: true }) : null
            const hiddenUntil = g.visible_from && new Date(g.visible_from).getTime() > Date.now() ? g.visible_from : null
            return (
              <li key={g.id}>
                <button className="game-card" onClick={() => go({ name: 'game', gameId: g.id })}>
                  <div className="game-card-date">
                    <span className="day">{fmtShortDay(g.starts_at, g.timezone)}</span>
                    <span className="time">{fmtRange(g.starts_at, g.ends_at, g.timezone)}</span>
                  </div>
                  <div className="game-card-body">
                    {all && <span className="chip chip-group">{g.group_name}</span>}
                    <strong className="title">{g.title}</strong>
                    {g.location && <span className="muted">{g.location}</span>}
                    {cost && <span className="small fee-line">{cost}</span>}
                    {hiddenUntil && <span className="chip chip-hidden">Hidden until {fmtShortDay(hiddenUntil, g.timezone)}, {fmtTime(hiddenUntil, g.timezone)}</span>}
                    {g.status === 'cancelled' && g.cancel_reason && <span className="cancel-card-reason">{g.cancel_reason}</span>}
                    <div className="meter" aria-label={`${g.playing} of ${g.capacity} places taken`}>
                      <span style={{ width: `${Math.min(100, (g.playing / g.capacity) * 100)}%` }} />
                    </div>
                    <span className="small">
                      {g.playing}/{g.capacity} playing{g.waitlist > 0 ? ` · ${g.waitlist} waitlist` : full ? ' · full' : ` · ${g.capacity - g.playing} spots left`}
                    </span>
                  </div>
                  <div className="game-card-status">
                    {g.status === 'cancelled'
                      ? <span className="cancel-label"><span aria-hidden="true" className="cancel-label-i">i</span>Cancelled</span>
                      : g.status !== 'open' ? <span className="badge badge-closed">Closed</span>
                      : <StatusChip me={g.me} />}
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <button className="link center-self" onClick={() => setPast(p => !p)}>{past ? 'Show upcoming games' : 'Show past games'}</button>
    </section>
  )
}
