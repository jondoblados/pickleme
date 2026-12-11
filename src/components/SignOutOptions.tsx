import { useState } from 'react'
import { Notice } from './ui'

/** Profile sign-out: this device by default, or every device after a confirmation step. */
export function SignOutOptions({ onSignOut }: { onSignOut: (everywhere: boolean) => Promise<string | null> }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState<'device' | 'all' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const run = async (everywhere: boolean) => {
    setBusy(everywhere ? 'all' : 'device'); setError(null)
    const problem = await onSignOut(everywhere)
    if (problem) { setError(problem); setBusy(null) }
  }
  return <div className="card stack sign-out-card"><h2>Sign out</h2>
    <p className="small muted">Sign out ends your session on this device only. You'll stay signed in on your other phones and computers.</p>
    <div className="row wrap">
      <button className="btn" disabled={busy !== null} onClick={() => run(false)}>{busy === 'device' ? 'Signing out…' : 'Sign out'}</button>
      {!confirming && <button className="btn btn-ghost" disabled={busy !== null} onClick={() => setConfirming(true)}>Sign out on all devices</button>}
    </div>
    {confirming && <div className="stack" role="group" aria-label="Confirm sign out on all devices">
      <p className="small">This signs you out of PickleMe everywhere, including this device. You'll need a new sign-in code on each one.</p>
      <div className="row wrap">
        <button className="btn btn-danger-ghost" disabled={busy !== null} onClick={() => run(true)}>{busy === 'all' ? 'Signing out…' : 'Sign out everywhere'}</button>
        <button className="btn btn-ghost" disabled={busy !== null} onClick={() => setConfirming(false)}>Cancel</button>
      </div></div>}
    {error && <Notice tone="error">{error}</Notice>}
  </div>
}
