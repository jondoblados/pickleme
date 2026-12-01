// FR-022: unit tests for the weather-fetch-nea helpers (request building and response checks).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BASE, USER_AGENT, feedHeaders, feedUrl, interpret, looksValid } from '../supabase/functions/weather-fetch-nea/nea.js'

const areas = Array.from({ length: 47 }, (_, i) => ({ area: `Area ${i}`, forecast: 'Cloudy' }))
const twoHr = {
  area_metadata: areas.map(a => ({ name: a.area, label_location: { latitude: 1.3, longitude: 103.8 } })),
  items: [{ update_timestamp: '2026-12-01T21:06:40+08:00', timestamp: '2026-12-01T21:00:00+08:00',
    valid_period: { start: '2026-12-01T21:00:00+08:00', end: '2026-12-01T23:00:00+08:00', text: '9.00 pm to 11.00 pm' },
    forecasts: areas }],
}
const day24 = { records: [{ date: '2026-12-01', updatedTimestamp: '2026-12-01T19:41:07+08:00',
  general: { forecast: { code: 'TL', text: 'Thundery Showers' }, temperature: { low: 24, high: 34 },
    validPeriod: { start: '2026-12-01T18:00:00+08:00', end: '2026-12-02T18:00:00+08:00' } },
  periods: [{ timePeriod: { start: '2026-12-01T18:00:00+08:00', end: '2026-12-02T06:00:00+08:00' },
    regions: { east: { code: 'CL', text: 'Cloudy' } } }] }] }
const fourDay = { records: [{ date: '2026-12-01', updatedTimestamp: '2026-12-01T17:51:02+08:00',
  forecasts: [{ timestamp: '2026-12-02T00:00:00+08:00', forecast: { code: 'TL', text: 'Thundery Showers' },
    temperature: { low: 24, high: 34 } }] }] }
const ok = data => ({ code: 0, data, errorMsg: '' })

test('feed URLs use the data.gov.sg v2 real-time API', () => {
  assert.equal(BASE, 'https://api-open.data.gov.sg/v2/real-time/api')
  assert.equal(feedUrl('two_hr'), `${BASE}/two-hr-forecast`)
  assert.equal(feedUrl('twenty_four_hr'), `${BASE}/twenty-four-hr-forecast`)
  assert.equal(feedUrl('four_day'), `${BASE}/four-day-outlook`)
  assert.throws(() => feedUrl('psi'), /unknown_feed/)
})

test('API key is sent only in the x-api-key header', () => {
  assert.deepEqual(feedHeaders('k123'), { Accept: 'application/json', 'User-Agent': USER_AGENT, 'x-api-key': 'k123' })
  assert.ok(!feedUrl('two_hr').includes('k123'))
})

test('valid responses return only the data object', () => {
  for (const [feed, data] of [['two_hr', twoHr], ['twenty_four_hr', day24], ['four_day', fourDay]]) {
    const r = interpret(feed, 200, ok(data))
    assert.equal(r.error, null, feed)
    assert.deepEqual(r.data, data)
  }
})

test('HTTP and API errors are mapped and never return data', () => {
  assert.deepEqual(interpret('two_hr', 429, ok(twoHr)), { data: null, error: 'rate_limited' })
  assert.deepEqual(interpret('two_hr', 401, null), { data: null, error: 'auth_401' })
  assert.deepEqual(interpret('two_hr', 403, null), { data: null, error: 'auth_403' })
  assert.deepEqual(interpret('two_hr', 503, null), { data: null, error: 'http_503' })
  assert.deepEqual(interpret('two_hr', 200, null), { data: null, error: 'invalid_json' })
  assert.deepEqual(interpret('two_hr', 200, { code: 17, data: twoHr }), { data: null, error: 'api_code_17' })
})

test('wrong or incomplete shapes are rejected', () => {
  assert.equal(looksValid('two_hr', day24), false)
  assert.equal(looksValid('four_day', twoHr), false)
  assert.equal(looksValid('twenty_four_hr', fourDay), false)
  assert.equal(looksValid('two_hr', { ...twoHr, items: [{ ...twoHr.items[0], forecasts: areas.slice(0, 5) }] }), false)
  assert.equal(looksValid('two_hr', { ...twoHr, items: [{ ...twoHr.items[0], valid_period: {} }] }), false)
  assert.equal(looksValid('four_day', { records: [{ ...fourDay.records[0], forecasts: [] }] }), false)
  assert.equal(looksValid('bogus', twoHr), false)
  assert.equal(interpret('two_hr', 200, ok([])).error, 'invalid_payload')
})
