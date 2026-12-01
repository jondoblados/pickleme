// FR-022: unit tests for NEA forecast-area suggestions.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distanceKm, isCloseCall, methodFor, rankAreas } from '../src/lib/nea-areas.js'

// Label points from the live two-hour feed (2026-12-01).
const areas = [
  { name: 'Bedok', latitude: 1.321, longitude: 103.924 },
  { name: 'Changi', latitude: 1.357, longitude: 103.987 },
  { name: 'Tampines', latitude: 1.345, longitude: 103.944 },
  { name: 'City', latitude: 1.292, longitude: 103.844 },
]
const CBP1 = [1.334835, 103.966571]

test('distance matches known CBP1 figures', () => {
  assert.ok(Math.abs(distanceKm(...CBP1, 1.345, 103.944) - 2.7) < 0.15)
  assert.ok(Math.abs(distanceKm(...CBP1, 1.357, 103.987) - 3.3) < 0.15)
  assert.equal(distanceKm(1.3, 103.8, 1.3, 103.8), 0)
})

test('areas are ranked nearest first with rounded km', () => {
  const r = rankAreas(areas, ...CBP1)
  assert.deepEqual(r.map(a => a.name), ['Tampines', 'Changi', 'Bedok', 'City'])
  assert.equal(r[0].km, Math.round(r[0].km * 10) / 10)
})

test('bad input gives no suggestions', () => {
  assert.deepEqual(rankAreas(null, ...CBP1), [])
  assert.deepEqual(rankAreas(areas, NaN, 103.9), [])
  assert.deepEqual(rankAreas([{ name: 'X' }, ...areas], ...CBP1).length, 4)
})

test('method is nearest only for the top suggestion', () => {
  const r = rankAreas(areas, ...CBP1)
  assert.equal(methodFor(r, 'Tampines'), 'nearest')
  assert.equal(methodFor(r, 'Changi'), 'override')
  assert.equal(methodFor([], 'Changi'), 'override')
})

test('close calls are flagged', () => {
  assert.equal(isCloseCall(rankAreas(areas, ...CBP1)), true) // 2.7 vs 3.3 km
  assert.equal(isCloseCall(rankAreas(areas, 1.292, 103.844)), false) // at City
  assert.equal(isCloseCall([{ name: 'A', km: 1 }]), false)
})
