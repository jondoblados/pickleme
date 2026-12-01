// FR-022: pure helpers for weather-fetch-nea (no Deno or network APIs), so they can be unit-tested in Node.
export const USER_AGENT = 'PickleMe-weather/1.0 (+https://jon.doblados.net/pickleme/)'
export const BASE = 'https://api-open.data.gov.sg/v2/real-time/api'
export const FEEDS = {
  two_hr: 'two-hr-forecast',
  twenty_four_hr: 'twenty-four-hr-forecast',
  four_day: 'four-day-outlook',
}

export function feedUrl(feed) {
  const path = FEEDS[feed]
  if (!path) throw new Error('unknown_feed')
  return `${BASE}/${path}`
}

export function feedHeaders(apiKey) {
  return { Accept: 'application/json', 'User-Agent': USER_AGENT, 'x-api-key': apiKey }
}

const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v)

// Light shape check of the response's "data" object; the database validates fully before storing.
export function looksValid(feed, data) {
  if (!obj(data)) return false
  if (feed === 'two_hr') {
    const i = data.items?.[0]
    return Array.isArray(data.area_metadata) && obj(i) && typeof i.update_timestamp === 'string' &&
      obj(i.valid_period) && typeof i.valid_period.start === 'string' && typeof i.valid_period.end === 'string' &&
      Array.isArray(i.forecasts) && i.forecasts.length >= 40 &&
      i.forecasts.every(f => typeof f?.area === 'string' && typeof f?.forecast === 'string')
  }
  const r = data.records?.[0]
  if (!obj(r) || typeof r.updatedTimestamp !== 'string') return false
  if (feed === 'twenty_four_hr')
    return obj(r.general) && typeof r.general.forecast?.text === 'string' && Array.isArray(r.periods)
  if (feed === 'four_day')
    return Array.isArray(r.forecasts) && r.forecasts.length > 0 &&
      r.forecasts.every(f => typeof f?.timestamp === 'string' && typeof f?.forecast?.text === 'string')
  return false
}

// Turns an HTTP status and parsed body into { data, error }. Only "data" is stored.
export function interpret(feed, status, body) {
  if (status === 429) return { data: null, error: 'rate_limited' }
  if (status === 401 || status === 403) return { data: null, error: `auth_${status}` }
  if (status < 200 || status >= 300) return { data: null, error: `http_${status}` }
  if (!obj(body)) return { data: null, error: 'invalid_json' }
  if (body.code !== 0) return { data: null, error: `api_code_${String(body.code).slice(0, 20)}` }
  if (!looksValid(feed, body.data)) return { data: null, error: 'invalid_payload' }
  return { data: body.data, error: null }
}
