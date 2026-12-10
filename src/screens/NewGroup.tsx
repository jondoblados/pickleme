// FR-001 UI: platform admins create a group and choose its first admin. The server (create_group) checks everything again.
import { useMemo, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { friendlyError } from '../lib/errors'
import { Notice } from '../components/ui'
import { CAPACITY_MAX, CAPACITY_MIN, DEFAULT_CAPACITY, DEFAULT_TIMEZONE, GROUP_NAME_MAX, createdGroupOutcome,
  timezoneOptions, validateNewGroup, type AdminMode, type CreatedGroup, type NewGroupErrors } from '../lib/new-group.js'

const focusFirstError = () => requestAnimationFrame(() =>
  document.querySelector<HTMLElement>('.narrow-form [aria-invalid="true"]')?.focus())

export function NewGroup({ existingNames, onOpenGroup, onDone }: {
  existingNames: string[]
  /** Called when the platform admin is the new group's admin, so the app can switch to it. */
  onOpenGroup: (group: CreatedGroup) => void | Promise<void>
  onDone: () => void
}) {
  const zones = useMemo(() => timezoneOptions(), [])
  const [name, setName] = useState('')
  const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE)
  const [capacity, setCapacity] = useState(String(DEFAULT_CAPACITY))
  const [adminMode, setAdminMode] = useState<AdminMode>('self')
  const [adminEmail, setAdminEmail] = useState('')
  const [errors, setErrors] = useState<NewGroupErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<CreatedGroup | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const check = validateNewGroup({ name, timezone, capacity, adminMode, adminEmail }, existingNames)
    setErrors(check.errors); setError(null)
    if (!check.value) { focusFirstError(); return }
    setBusy(true)
    try {
      const result = await api.createGroup(check.value)
      if (createdGroupOutcome(result).open) { await onOpenGroup(result); return }
      setCreated(result)
    } catch (err) {
      const raw = (err as { message?: string })?.message
      if (raw === 'group_name_taken') { setErrors({ name: friendlyError(err) }); focusFirstError() }
      else setError(raw === 'forbidden' ? 'Only platform admins can create groups.' : friendlyError(err))
    }
    setBusy(false)
  }

  if (created) {
    const o = createdGroupOutcome(created)
    return <section className="stack narrow-form">
      <h1 className="display">Group created</h1>
      <div className="card stack">
        <Notice tone="ok"><strong>{o.title}</strong></Notice>
        <p>{o.detail}</p>
        <dl className="kv small">
          <dt>Timezone</dt><dd>{created.timezone.replace(/_/g, ' ')}</dd>
          <dt>Default player limit</dt><dd>{created.default_capacity}</dd>
        </dl>
        <div className="row wrap">
          <button className="btn btn-primary" onClick={() => { setCreated(null); setName(''); setAdminEmail(''); setAdminMode('self') }}>Create another group</button>
          <button className="btn btn-ghost" onClick={onDone}>Done</button>
        </div>
      </div>
    </section>
  }

  return <section className="stack narrow-form">
    <h1 className="display">Create a group</h1>
    <p className="lede">Only platform admins see this page. The new group starts with no members apart from its first admin.</p>
    <form className="card stack" onSubmit={submit} noValidate>
      <label className="field"><span>Group name</span>
        <input value={name} onChange={e => setName(e.target.value)} maxLength={GROUP_NAME_MAX + 10} required
          placeholder="e.g. Tampines Weekend Dinkers" aria-invalid={!!errors.name} />
        {errors.name ? <small className="field-error">{errors.name}</small>
          : <small className="muted">Must be different from every other group's name. Members see it in the header.</small>}
      </label>
      <label className="field"><span>Timezone</span>
        <select value={timezone} onChange={e => setTimezone(e.target.value)} aria-invalid={!!errors.timezone}>
          {zones.map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
        </select>
        {errors.timezone ? <small className="field-error">{errors.timezone}</small>
          : <small className="muted">Game times for this group are shown in this timezone.</small>}
      </label>
      <label className="field"><span>Default player limit</span>
        <input type="number" inputMode="numeric" min={CAPACITY_MIN} max={CAPACITY_MAX} value={capacity}
          onChange={e => setCapacity(e.target.value)} required aria-invalid={!!errors.capacity} />
        {errors.capacity ? <small className="field-error">{errors.capacity}</small>
          : <small className="muted">Filled in for each new game; organisers can change it per game.</small>}
      </label>
      <fieldset className="field choice-group">
        <legend>First admin</legend>
        <label className={`choice${adminMode === 'self' ? ' is-selected' : ''}`}>
          <input type="radio" name="admin" checked={adminMode === 'self'} onChange={() => setAdminMode('self')} />
          <span><strong>Me</strong><small className="muted">You join the group as its admin.</small></span>
        </label>
        <label className={`choice${adminMode === 'other' ? ' is-selected' : ''}`}>
          <input type="radio" name="admin" checked={adminMode === 'other'} onChange={() => setAdminMode('other')} />
          <span><strong>Someone else</strong><small className="muted">You aren't added to the group.</small></span>
        </label>
      </fieldset>
      {adminMode === 'other' && <label className="field"><span>Their email</span>
        <input type="email" inputMode="email" autoComplete="off" value={adminEmail} maxLength={254}
          onChange={e => setAdminEmail(e.target.value)} placeholder="name@example.com" aria-invalid={!!errors.adminEmail} />
        {errors.adminEmail ? <small className="field-error">{errors.adminEmail}</small>
          : <small className="muted">If they don't have a PickleMe account yet, they become admin when they first sign in with this email. No email is sent.</small>}
      </label>}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="row wrap">
        <button className="btn btn-primary" disabled={busy} type="submit">{busy ? 'Creating…' : 'Create group'}</button>
        <button className="btn btn-ghost" type="button" onClick={onDone} disabled={busy}>Cancel</button>
      </div>
    </form>
  </section>
}

/** Shown on the Profile page to platform admins only. */
export function PlatformAdminCard({ onCreate, onConsole }: { onCreate: () => void; onConsole: () => void }) {
  return <div className="card stack platform-card"><h2>Platform admin</h2>
    <p className="small muted">See every group, open any group's Activity log, and create groups with their first admin.</p>
    <div className="row wrap"><button className="btn btn-primary" onClick={onConsole}>Open platform console</button>
      <button className="btn" onClick={onCreate}>Create a group</button></div></div>
}
