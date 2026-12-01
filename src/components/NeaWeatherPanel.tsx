// FR-022: NEA/MSS forecast card. Presentational only (also used by the review harness).
// Shows official area and period forecasts as issued: no hourly rain chances, no "Now" label, and a
// two-hour forecast is never stretched across a longer game.
import { fmtDay, fmtShortDay, fmtTime } from '../lib/time'
import { localHour, neaIcon, type NeaDay, type NeaFour, type NeaView } from '../lib/nea-view.js'
import { WeatherIcon } from './WeatherIcon'

const iso = (ms: number) => new Date(ms).toISOString()
const t = (ms: number, tz: string) => fmtTime(iso(ms), tz)
const span = (a: number, b: number, tz: string) => `${t(a, tz)}–${t(b, tz)}`
const range = (a: number | null, b: number | null) =>
  a == null || b == null ? null : a === b ? `${a}°C` : `${a}–${b}°C`
const REGION: Record<string, string> = { north: 'North', south: 'South', east: 'East', west: 'West', central: 'Central' }
/** Same-day times show as "5:36 pm"; other days add the date. */
function when(v: string, tz: string) {
  return fmtDay(v, tz) === fmtDay(new Date().toISOString(), tz) ? fmtTime(v, tz) : `${fmtShortDay(v, tz)}, ${fmtTime(v, tz)}`
}
const isNight = (ms: number, tz: string) => { const h = localHour(ms, tz); return h >= 19 || h < 7 }

type Shown = Exclude<NeaView, { kind: 'hidden' } | { kind: 'setup' } | { kind: 'area_setup' }>

export function NeaWeatherPanel({ view, onEditArea, onEditVenue }: { view: Shown; onEditArea?: () => void; onEditVenue?: () => void }) {
  const tz = view.timezone
  const manage = view.canManage && (onEditArea || onEditVenue) ? <>
    {onEditArea && <button className="link wx-edit" onClick={onEditArea}>Change area</button>}
    {onEditArea && onEditVenue && ' · '}
    {onEditVenue && <button className="link wx-edit" onClick={onEditVenue}>Change venue</button>}
  </> : null

  if (view.kind === 'not_yet' || view.kind === 'pending' || view.kind === 'unavailable') {
    return (
      <section className="card weather wx-compact" aria-label="Weather">
        <WeatherIcon kind="partly" size={28} />
        <p className="small">
          {view.kind === 'not_yet' ? <>The official NEA/MSS forecast for this game appears from <b>{fmtDay(view.availableFrom, tz)}</b>, the day before.</>
            : view.kind === 'pending' ? 'The official forecast will appear after the next update, within about 15 minutes.'
            : 'The forecast could not be loaded. It will be tried again at the next update — sign-ups work as normal.'}
        </p>
        {manage && <span className="small">{manage}</span>}
      </section>
    )
  }

  const thunder = [view.kind === 'game_day' ? view.two?.text : null, view.day?.raw, ...(view.day?.periods.map(p => p.raw) ?? []), view.four?.raw]
    .some(x => /thunder/i.test(x ?? ''))
  const gameLine = `${fmtShortDay(iso(view.gameStart), tz)}, ${span(view.gameStart, view.gameEnd, tz)}`

  const foot = (stamps: { label: string; issued: string; fetched: string; stale: boolean }[]) => (
    <div className="wx-foot small muted">
      {stamps.filter(s => s.stale).map(s => (
        <p key={s.label} className="wx-warn" role="status">The {s.label.toLowerCase()} is out of date — it was last checked {when(s.fetched, tz)}. It updates automatically.</p>
      ))}
      {view.lastAttemptFailed && !stamps.some(s => s.stale) && <p className="wx-note">The latest update failed; showing the most recent forecast.</p>}
      {stamps.map(s => <p key={s.label}>{s.label}: issued {when(s.issued, tz)} · checked {when(s.fetched, tz)}</p>)}
      <p>Official area forecast — NEA / Meteorological Service Singapore, via{' '}
        <a href="https://data.gov.sg/" target="_blank" rel="noopener noreferrer">data.gov.sg</a>
        {' '}(<a href="https://data.gov.sg/open-data-licence" target="_blank" rel="noopener noreferrer">Singapore Open Data Licence</a>).
        {manage && <> · {manage}</>}</p>
      <p>This is an area forecast, not live conditions at the court. Forecasts can change; any cancellation will come from your organiser.</p>
    </div>
  )
  const thunderNote = thunder && (
    <div className="wx-game wx-game-thunder"><p className="small">Thundery showers are forecast. Check the venue’s lightning rules before heading out.</p></div>
  )

  if (view.kind === 'day_before') {
    const main = view.four
    return (
      <section className="card weather" aria-labelledby="wx-title">
        <div className="wx-head">
          <h2 id="wx-title">Weather for {fmtShortDay(iso(view.gameStart), tz)}</h2>
          <span className="wx-tag">Singapore-wide outlook</span>
        </div>
        {main ? <Outlook four={main} /> : view.day && <DayOutlook day={view.day} tz={tz} />}
        <p className="small"><b>Your game:</b> {gameLine}.</p>
        {thunderNote}
        <p className="small wx-note">This is NEA’s outlook for the whole of Singapore on the game date. On game day, the two-hour
          forecast for <b>{view.area}</b> appears from about <b>{t(view.twoHourFrom, tz)}</b>.</p>
        {foot([
          ...(main ? [{ label: 'Four-day outlook', issued: main.issuedAt, fetched: main.fetchedAt, stale: main.stale }] : []),
          ...(!main && view.day ? [{ label: '24-hour forecast', issued: view.day.issuedAt, fetched: view.day.fetchedAt, stale: view.day.stale }] : []),
        ])}
      </section>
    )
  }

  // Game day
  const two = view.two
  const regionName = view.day?.region ? REGION[view.day.region] ?? view.day.region : null
  return (
    <section className="card weather" aria-labelledby="wx-title">
      <div className="wx-head">
        <h2 id="wx-title">Weather for your game</h2>
        <span className="wx-tag">Official area forecast</span>
      </div>
      <p className="small"><b>Your game:</b> {gameLine}.</p>

      {two ? (
        <div className="wx-two">
          <p className="wx-two-label">Two-hour forecast · {two.area}</p>
          <div className="wx-summary">
            <WeatherIcon kind={neaIcon(two.text, !isNight(two.validFrom, tz))} size={56} />
            <div>
              <p className="wx-cond">{two.text}</p>
              <p className="small">Valid <b>{span(two.validFrom, two.validTo, tz)}</b></p>
            </div>
          </div>
          <p className="small wx-cover">{two.coversWholeGame
            ? 'Covers your whole game.'
            : <>Covers <b>{span(two.coversFrom, two.coversTo, tz)}</b> of your game.
                {view.uncovered && <> For {span(view.uncovered.from, view.uncovered.to, tz)}, see the outlook below; the next two-hour forecast is issued about every 30 minutes.</>}</>}</p>
        </div>
      ) : !view.ended && view.twoHourFrom != null && (
        <p className="small wx-note">The two-hour forecast for <b>{view.area}</b> covering your game appears from about <b>{t(view.twoHourFrom, tz)}</b>.</p>
      )}

      {view.day && (view.day.periods.length > 0 ? (
        <div className="wx-periods">
          <p className="wx-two-label">{regionName ? `${regionName} region` : 'Singapore'} · 24-hour forecast</p>
          <ul className="wx-period-list">
            {view.day.periods.map(p => (
              <li key={p.from}>
                <WeatherIcon kind={neaIcon(p.raw, !isNight(p.from, tz))} size={30} />
                <span><b>{p.text}</b><span className="small muted wx-coords">{span(p.from, p.to, tz)}</span></span>
              </li>
            ))}
          </ul>
          {range(view.day.tmin, view.day.tmax) && <p className="small muted">Singapore-wide {range(view.day.tmin, view.day.tmax)} over the 24 hours.</p>}
        </div>
      ) : (
        <div className="wx-periods"><p className="wx-two-label">Singapore · 24-hour forecast</p><DayOutlook day={view.day} tz={tz} /></div>
      ))}
      {!view.day && view.four && <div className="wx-periods"><p className="wx-two-label">Singapore · today’s outlook</p><Outlook four={view.four} /></div>}

      {thunderNote}
      {foot([
        ...(two ? [{ label: 'Two-hour forecast', issued: two.issuedAt, fetched: two.fetchedAt, stale: two.stale }] : []),
        ...(view.day ? [{ label: '24-hour forecast', issued: view.day.issuedAt, fetched: view.day.fetchedAt, stale: view.day.stale }] : []),
        ...(!view.day && view.four ? [{ label: 'Four-day outlook', issued: view.four.issuedAt, fetched: view.four.fetchedAt, stale: view.four.stale }] : []),
      ])}
    </section>
  )
}

function Outlook({ four }: { four: NeaFour }) {
  return (
    <div className="wx-summary">
      <WeatherIcon kind={neaIcon(four.raw)} size={56} />
      <div>
        <p className="wx-cond">{four.text}</p>
        <p className="small">{[four.summary && four.summary !== four.text ? four.summary : null, range(four.tmin, four.tmax)].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  )
}

function DayOutlook({ day, tz }: { day: NeaDay; tz: string }) {
  return (
    <div className="wx-summary">
      <WeatherIcon kind={neaIcon(day.raw)} size={48} />
      <div>
        <p className="wx-cond">{day.text}</p>
        <p className="small">{[range(day.tmin, day.tmax), `${fmtShortDay(iso(day.validFrom), tz)} ${t(day.validFrom, tz)} to ${fmtShortDay(iso(day.validTo), tz)} ${t(day.validTo, tz)}`].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  )
}
