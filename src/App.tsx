import { useCallback, useEffect, useRef, useState } from 'react'
import { isAuthSessionMissingError, type Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { PENDING_KEY } from './lib/otp.js'
import { selectedGroupKey, readSelectedGroup, resolveSelectedGroup, groupForRoute, routeAfterSwitch, canViewActivityLog, isPlatformLogView, linkSwitchNotice, inviteWelcome, defaultGamesScope, gamesScopeKey, readGamesScope, type GamesScope } from './lib/selected-group.js'
import { api, isOrganiser, type Me } from './lib/api'
import { endDeletedSession, isDeletedAccount, friendlyError, clearStoredSession } from './lib/errors'
import { isLostSessionError, signOutScope, SESSION_ENDED_FLAG } from './lib/session.js'
import { SignOutOptions } from './components/SignOutOptions'
import { isInfoView, isInviteToken, parseRoute, routeToSearch, withView, type Route } from './lib/route'
import { ToastProvider, Spinner, Notice, useToast } from './components/ui'
import { SignIn } from './screens/SignIn'
import { AuthConfirm } from './screens/AuthConfirm'
import { ProfileForm } from './screens/ProfileForm'
import { ProfilePhoto } from './screens/ProfilePhoto'
import { Home } from './screens/Home'
import { GameFeatures } from './screens/GameFeatures'
import { GameForm } from './screens/GameForm'
import { Members } from './screens/Members'
import { ActivityLog } from './screens/ActivityLog'
import { NewGroup, PlatformAdminCard } from './screens/NewGroup'
import { PlatformConsole, PlatformGroupLog } from './screens/PlatformConsole'
import { Wordmark } from './components/Wordmark'
import { Faq, Footer, PrivacyPolicy } from './screens/InfoPages'
function readHashError(): string | null {
  if (!window.location.hash.includes('error')) return null
  const h = new URLSearchParams(window.location.hash.slice(1)), code = h.get('error_code') || h.get('error')
  history.replaceState(null, '', window.location.pathname + window.location.search)
  if (code === 'otp_expired') return 'That sign-in link has expired or was already used. Enter your email to get a new one.'
  return h.get('error_description')?.replace(/\+/g, ' ') || 'Sign-in failed. Please request a new link.'
}
export default function App() { return <ToastProvider><Root /></ToastProvider> }
function Root() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [search, setSearch] = useState(window.location.search)
  const [hashError] = useState(readHashError)
  // A session found dead at startup; ignore late auth events that still carry it.
  const deadToken = useRef<string | null>(null)
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        const { error } = await supabase.auth.getUser()
        const status = (error as { status?: number } | null)?.status
        // The auth library reports a session removed on the server as "session missing" and clears it itself.
        const gone = !!error && (status === 401 || status === 403 || isAuthSessionMissingError(error))
        if (error && (isDeletedAccount(error.message) || gone)) deadToken.current = data.session.access_token
        if (error && isDeletedAccount(error.message)) { endDeletedSession(); setSession(null); return }
        // Signed out elsewhere (for example "Sign out on all devices"): the stored session is no longer valid.
        if (gone) {
          try { sessionStorage.setItem(SESSION_ENDED_FLAG, '1') } catch { /* private mode */ }
          const { error: outError } = await supabase.auth.signOut({ scope: 'local' })
          if (outError) clearStoredSession()
          setSession(null); return
        }
      }
      setSession(data.session)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      if (s && s.access_token === deadToken.current) return
      if (s) { try { localStorage.removeItem(PENDING_KEY) } catch { /* private mode */ } }
      setSession(s)
      if (s && window.location.hash.includes('access_token')) history.replaceState(null, '', window.location.pathname + window.location.search)
    })
    const onPop = () => setSearch(window.location.search)
    window.addEventListener('popstate', onPop)
    return () => { sub.subscription.unsubscribe(); window.removeEventListener('popstate', onPop) }
  }, [])
  const setUrl = useCallback((s: string, replace = false) => {
    const url = window.location.pathname + s
    if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url)
    setSearch(s); if (!replace) window.scrollTo(0, 0)
  }, [])
  if (new URLSearchParams(search).get('auth') === 'confirm') return <AuthConfirm search={search} onDone={next => setUrl(next, true)} />
  if (session === undefined) return <div className="page center"><Spinner /></div>
  const openInfo = (view: 'privacy' | 'faq') => setUrl(withView(search, view))
  if (!session) {
    if (isInfoView(search)) return <PublicInfo search={search} onNav={openInfo} onBack={() => setUrl(withView(search, null))} />
    return <SignIn search={search} initialError={hashError} footer={<Footer onNav={openInfo} dark />} />
  }
  return <SignedIn key={session.user.id} session={session} search={search} setUrl={setUrl} />
}
function PublicInfo({ search, onNav, onBack }: { search: string; onNav: (v: 'privacy' | 'faq') => void; onBack: () => void }) {
  return <div className="app"><header className="topbar"><div className="topbar-inner">
    <button className="brand" onClick={onBack} aria-label="PickleMe sign in"><Wordmark small /></button>
    <button className="btn btn-ghost btn-sm" onClick={onBack}>Sign in</button>
  </div></header><main className="page">
    {new URLSearchParams(search).get('view') === 'faq' ? <Faq onNav={onNav} /> : <PrivacyPolicy onNav={onNav} />}
  </main><Footer onNav={onNav} /></div>
}
function SignedIn({ session, search, setUrl }: { session: Session; search: string; setUrl: (s: string, replace?: boolean) => void }) {
  const toast = useToast()
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [gameGroup, setGameGroup] = useState<{gameId:string;groupId:string}|null>(null)
  // FR-002 phase 3: the group the app shows, saved per user on this device.
  const groupKey = selectedGroupKey(session.user.id)
  const [savedGroupId, setSavedGroupId] = useState<string|null>(() => {
    try { return readSelectedGroup(localStorage.getItem(groupKey)) } catch { return null }
  })
  const selectGroup = useCallback((id: string) => {
    setSavedGroupId(id)
    try { localStorage.setItem(groupKey, id) } catch { /* private mode */ }
  }, [groupKey])
  // FR-002: Games-page scope (This group / All my groups), saved per user on this device so it lasts across visits.
  // null until chosen, so the default follows the group count.
  const scopeKey = gamesScopeKey(session.user.id)
  const [gamesScope, setGamesScopeState] = useState<GamesScope|null>(() => {
    try { return readGamesScope(localStorage.getItem(scopeKey)) } catch { return null }
  })
  const setGamesScope = useCallback((s: GamesScope) => {
    setGamesScopeState(s)
    try { localStorage.setItem(scopeKey, s) } catch { /* private mode */ }
  }, [scopeKey])
  // FR-023: only platform admins see Create group. The server checks again on every call.
  const [platformAdmin, setPlatformAdmin] = useState<boolean|null>(null)
  useEffect(() => { api.amIPlatformAdmin().then(v => setPlatformAdmin(v === true), () => setPlatformAdmin(false)) }, [])
  const inviteHandled = useRef<string|null>(null)
  const loadMe = useCallback(async () => {
    try { setMe(await api.getMe()); setError(null) } catch (e) { setError(friendlyError(e)) }
  }, [])
  // Redeem a group invite only once the user has a display name, so the activity log
  // records who joined. The ?invite= parameter stays in the URL until then.
  const redeemInvite = useCallback(async (currentSearch: string) => {
    const q = new URLSearchParams(currentSearch), invite = q.get('invite')
    if (!isInviteToken(invite) || inviteHandled.current===invite) return false
    inviteHandled.current=invite
    try {
      const r = await api.redeemInvite(invite)
      // FR-003: show the group the invite is for, even if another group was selected before.
      let name: string | undefined
      try { const m = await api.getMe(); setMe(m); name = m.groups.find(g => g.id === r.group_id)?.name } catch { /* loadMe follows */ }
      selectGroup(r.group_id); setGamesScope('group')
      toast(inviteWelcome(r.already_member, name))
      q.delete('invite'); setUrl(q.toString() ? `?${q}` : '', true)
      return true
    } catch (e) { toast(friendlyError(e), 'error'); return false }
  }, [setUrl, toast, selectGroup, setGamesScope])
  useEffect(() => {
    let active=true
    void (async () => {
      try {
        const m = await api.getMe()
        if (!active) return
        if (m.display_name && await redeemInvite(search)) { if (active) await loadMe(); return }
        setMe(m); setError(null)
      } catch (e) { if (active) setError(friendlyError(e)) }
    })()
    return ()=>{active=false}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const route = parseRoute(search)
  const selectedGame = route.name==='game' || route.name==='edit-game' ? route.gameId : null
  useEffect(()=>{
    if(!selectedGame) return
    let active=true
    void (async()=>{
      const {data,error}=await supabase.rpc('preview_shared_game',{p_game_id:selectedGame})
      if(active && !error && data) setGameGroup({gameId:selectedGame,groupId:(data as {group_id:string}).group_id})
    })()
    return ()=>{active=false}
  },[selectedGame])
  // Opening a game from one of your groups selects that group, so Games and Members follow it afterwards.
  const gameGroupId = selectedGame && gameGroup?.gameId===selectedGame ? gameGroup.groupId : null
  // FR-003: say so when a link changes the group shown, unless the user has just joined that group from the link.
  const justJoined = useRef<string|null>(null)
  useEffect(()=>{
    if(!gameGroupId || gameGroupId===savedGroupId || !me?.groups.some(g=>g.id===gameGroupId)) return
    const note = linkSwitchNotice(me.groups, resolveSelectedGroup(me.groups, savedGroupId)?.id ?? null, gameGroupId, justJoined.current)
    justJoined.current = null
    selectGroup(gameGroupId)
    if (note) toast(note)
  },[gameGroupId, savedGroupId, me, selectGroup, toast])
  const go = useCallback((r: Route) => setUrl(routeToSearch(r)), [setUrl])
  // Sign out ends this device's session only; Profile also offers every device.
  const signOutWith = async (everywhere: boolean): Promise<string | null> => {
    const { error } = await supabase.auth.signOut({ scope: signOutScope(everywhere) })
    if (error && everywhere && !isLostSessionError(error.message)) return "Couldn't sign out your other devices. Check your connection and try again."
    if (error) { clearStoredSession(); window.location.replace(window.location.pathname); return null }
    setUrl('', true); return null
  }
  const signOut = () => { void signOutWith(false) }
  if (error) return <Shell me={null} go={go} signOut={signOut}><Notice tone="error">{error}</Notice><button className="btn" onClick={loadMe}>Try again</button></Shell>
  if (!me) return <div className="page center"><Spinner /></div>
  if (!me.display_name && route.name !== 'privacy' && route.name !== 'faq') {
    return <div className="page narrow onboarding"><Wordmark /><h1 className="display">Welcome to PickleMe</h1>
      <p className="lede">Choose the name other players will see on the game lists.{isInviteToken(new URLSearchParams(search).get('invite')) ? ' You will join the group after you continue.' : ''}</p>
      <ProfileForm initial="" email={session.user.email ?? ''} onSaved={async () => { await redeemInvite(search); await loadMe() }} submitLabel="Continue" />
      <Footer onNav={v => setUrl(withView(search,v))} /></div>
  }
  const selected = resolveSelectedGroup(me.groups, savedGroupId)
  // On a game page, wait for the game's group before showing a group name or admin tabs.
  const group = (selectedGame && !gameGroupId ? null : groupForRoute(me.groups, selected, gameGroupId)) ?? undefined
  const organiser = isOrganiser(group?.role)
  let body
  if (route.name === 'privacy' || route.name === 'faq') {
    body = route.name === 'faq' ? <Faq onNav={v => setUrl(withView(search,v))} /> : <PrivacyPolicy onNav={v => setUrl(withView(search,v))} />
  } else if (route.name === 'new-group' && platformAdmin === null) {
    body = <div className="center"><Spinner /></div>
  } else if (route.name === 'new-group' && platformAdmin) {
    body = <NewGroup existingNames={me.groups.map(g => g.name)} onDone={() => go({ name: 'profile' })}
      onOpenGroup={async g => { await loadMe(); selectGroup(g.id); setGamesScope('group'); toast(`${g.name} is ready. You're its admin.`); go({ name: 'members' }) }} />
  } else if ((route.name === 'platform' || route.name === 'platform-log') && platformAdmin === null) {
    body = <div className="center"><Spinner /></div>
  } else if (route.name === 'platform' || route.name === 'platform-log') {
    // Phase 7: the server checks the platform role again for every call.
    body = !platformAdmin ? <Notice tone="error">Only platform admins can open the platform console.</Notice>
      : route.name === 'platform' ? <PlatformConsole go={go} onOpenGroup={id => { selectGroup(id); setGamesScope('group'); go({ name: 'home' }) }} />
      : <PlatformGroupLog key={route.groupId} groupId={route.groupId} go={go} />
  } else if (route.name === 'game') {
    body = <GameFeatures key={route.gameId} gameId={route.gameId} userId={session.user.id} go={go} onJoined={async groupId => { justJoined.current = groupId; await loadMe() }} />
  } else if (!group) {
    body = <div className="empty"><h1 className="display">You're signed in</h1>
      <p>Open a shared game link to join a group and game, or ask your organiser for a group invite.</p>
      {platformAdmin && <div className="row wrap"><button className="btn btn-primary" onClick={() => go({ name: 'platform' })}>Open platform console</button>
        <button className="btn" onClick={() => go({ name: 'new-group' })}>Create a group</button></div>}</div>
  } else if (route.name === 'activity') body = <ActivityLog key={group.id} group={group} platformView={isPlatformLogView(group, platformAdmin)} />
  else if (route.name === 'new-game' && organiser) body = <GameForm group={group} go={go} />
  else if (route.name === 'edit-game' && organiser) body = <GameForm group={group} gameId={route.gameId} go={go} />
  else if (route.name === 'members') body = <Members group={group} userId={session.user.id} onGroupChanged={loadMe} />
  else if (route.name === 'profile') body = <section className="stack"><h1 className="display">Your profile</h1>
    <ProfilePhoto userId={me.user_id} name={me.display_name} path={me.avatar_path ?? null} onChanged={loadMe} />
    <ProfileForm initial={me.display_name ?? ''} email={session.user.email ?? ''} submitLabel="Save name" onSaved={async () => { await loadMe(); toast('Name updated.') }} />
    {platformAdmin && <PlatformAdminCard onCreate={() => go({ name: 'new-group' })} onConsole={() => go({ name: 'platform' })} />}
    <SignOutOptions onSignOut={signOutWith} /></section>
  else body = <Home key={group.id} group={group} groupCount={me.groups.length}
    scope={gamesScope ?? defaultGamesScope(me.groups.length)} onScope={setGamesScope} go={go} />
  const switchGroup = (id: string) => {
    const next = me.groups.find(g => g.id === id)
    if (!next) return
    selectGroup(id)
    // Picking a group in the header shows that group's games.
    setGamesScope('group')
    go(routeAfterSwitch(route, next, platformAdmin))
  }
  return <Shell me={me} group={group} go={go} signOut={signOut} route={route} organiser={organiser} showLog={canViewActivityLog(group, platformAdmin)} onSwitchGroup={switchGroup}>{body}</Shell>
}
export function Shell({ me, group, go, signOut, route, organiser, showLog, onSwitchGroup, children }: {
  me: Me | null; group?: Me['groups'][number]; go: (r: Route) => void; signOut: () => void;
  route?: Route; organiser?: boolean; showLog?: boolean; onSwitchGroup?: (id: string) => void; children: React.ReactNode
}) {
  const logTab = showLog ?? group?.role === 'admin'
  const tab = route?.name
  return <div className="app"><header className="topbar"><div className="topbar-inner">
    <button className="brand" onClick={() => go({ name: 'home' })} aria-label="PickleMe home"><Wordmark small /></button>
    {group && me && me.groups.length > 1 && onSwitchGroup
      ? <select className="group-switcher" aria-label="Choose group" title={group.name} value={group.id}
          onChange={e => onSwitchGroup(e.target.value)}>
          {me.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      : group && <span className="group-name" title={group.name}>{group.name}</span>}
  </div>{me && <nav className="tabs" aria-label="Main">
    <button className={tab === 'home' || tab === 'game' ? 'active' : ''} onClick={() => go({ name: 'home' })}>Games</button>
    {group && <button className={tab === 'members' ? 'active' : ''} onClick={() => go({ name: 'members' })}>{organiser ? 'Members & invites' : 'Members'}</button>}
    {group && logTab && <button className={tab === 'activity' ? 'active' : ''} onClick={() => go({ name: 'activity' })}>Activity log</button>}
    <button className={tab === 'profile' ? 'active' : ''} onClick={() => go({ name: 'profile' })}>{me.display_name ?? 'Profile'}</button>
  </nav>}{!me && <button className="btn btn-ghost btn-sm" onClick={signOut}>Sign out</button>}</header>
  <main className="page">{children}</main><Footer onNav={v => go({ name: v })} /></div>
}
