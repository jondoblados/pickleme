// FR-022: fetch NEA/MSS forecasts from data.gov.sg for the shared NEA cache.
// Called by pg_cron through private.kick_nea_weather_fetch with the shared `x-outbox-secret` header.
// Deployed with verify_jwt = false; the secret is checked by the database in claim/complete.
// The three feeds are island-wide, so nothing about members, groups, games or venues is sent to data.gov.sg.
// The API key (Supabase secret DATA_GOV_SG_API_KEY) goes in the x-api-key header and is never logged.
// One attempt per feed per slot; a failure is recorded and the next slot tries again. A failed fetch
// never replaces a good forecast (enforced in complete_nea_fetch).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { feedHeaders, feedUrl, interpret } from './nea.js'

const URL = Deno.env.get('SUPABASE_URL')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const API_KEY = Deno.env.get('DATA_GOV_SG_API_KEY') ?? ''

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

type Claim = { id: number; feed: 'two_hr' | 'twenty_four_hr' | 'four_day' }

async function fetchFeed(c: Claim): Promise<{ data: unknown; error: string | null }> {
  if (!API_KEY) return { data: null, error: 'missing_api_key' }
  try {
    const res = await fetch(feedUrl(c.feed), { headers: feedHeaders(API_KEY), signal: AbortSignal.timeout(15000) })
    let body: unknown = null
    try { body = await res.json() } catch { body = null }
    return interpret(c.feed, res.status, body)
  } catch (e) {
    return { data: null, error: e instanceof DOMException && e.name === 'TimeoutError' ? 'timeout' : 'network_error' }
  }
}

Deno.serve(async req => {
  if (req.method !== 'POST') return json(405, { error: 'invalid_request' })
  const secret = req.headers.get('x-outbox-secret') ?? ''
  if (!secret) return json(401, { error: 'forbidden' })
  const db = createClient(URL, SERVICE, { auth: { persistSession: false } })

  const { data, error } = await db.rpc('claim_nea_fetches', { p_secret: secret })
  if (error) return json(error.code === '42501' ? 401 : 500, { error: error.code === '42501' ? 'forbidden' : 'claim_failed' })
  const claims = (data ?? []) as Claim[]

  // At most three requests per run, well inside the keyless limit of 6 per 10 seconds.
  const results = await Promise.all(claims.map(async c => ({ c, r: await fetchFeed(c) })))
  let ok = 0, failed = 0
  const errors: Record<string, string> = {}
  for (const { c, r } of results) {
    const { error: cErr } = await db.rpc('complete_nea_fetch',
      { p_secret: secret, p_id: c.id, p_payload: r.data, p_error: r.error })
    if (cErr || r.error) { failed++; errors[c.feed] = r.error ?? 'complete_failed' } else ok++
  }
  console.log(JSON.stringify({ event: 'weather_fetch_nea', claimed: claims.length, ok, failed, errors }))
  return json(200, { claimed: claims.length, ok, failed, errors })
})
