import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterGroups, roleLabel, adminLine, countsLine, shortDate, consoleLogGroup, isOversight } from '../src/lib/platform-console.js'

const gs = [{ name: 'East Coast Dinkers' }, { name: 'SCB Pickleball Club' }, { name: 'Tampines Weekend Dinkers' }]

test('search matches every word, ignoring case and spaces, and keeps order', () => {
  assert.deepEqual(filterGroups(gs, '').map(g => g.name), gs.map(g => g.name))
  assert.deepEqual(filterGroups(gs, '  dinkers ').map(g => g.name), ['East Coast Dinkers', 'Tampines Weekend Dinkers'])
  assert.deepEqual(filterGroups(gs, 'DINK east').map(g => g.name), ['East Coast Dinkers'])
  assert.deepEqual(filterGroups(gs, 'nothing'), [])
  assert.deepEqual(filterGroups(null, 'x'), [])
})

test('role chip', () => {
  assert.equal(roleLabel('admin'), "You're admin")
  assert.equal(roleLabel('organiser'), "You're organiser")
  assert.equal(roleLabel('player'), "You're a player")
  assert.equal(roleLabel(null), 'Not a member')
})

test('admin and counts lines', () => {
  assert.equal(adminLine({ admins: ['Jon'], admin_pending: false }), 'Admin: Jon')
  assert.equal(adminLine({ admins: ['Jon', 'Mei'], admin_pending: false }), 'Admins: Jon, Mei')
  assert.equal(adminLine({ admins: ['Jon'], admin_pending: true }), 'Admin: Jon · first admin pending')
  assert.equal(adminLine({ admins: [], admin_pending: true }), 'First admin pending sign-up')
  assert.equal(adminLine({ admins: [], admin_pending: false }), 'No admin')
  assert.equal(countsLine({ member_count: 1, upcoming_games: 0 }), '1 member · 0 upcoming games')
  assert.equal(countsLine({ member_count: 12, upcoming_games: 1 }), '12 members · 1 upcoming game')
})

test('dates use the group timezone', () => {
  assert.equal(shortDate('2026-12-10T17:00:00Z', 'Asia/Singapore'), '11 Dec 2026')
  assert.equal(shortDate('2026-12-10T17:00:00Z', 'UTC'), '10 Dec 2026')
  assert.equal(shortDate(null, 'UTC'), '—')
  assert.equal(shortDate('2026-12-10T17:00:00Z', 'Not/AZone'), shortDate('2026-12-10T17:00:00Z', undefined)) // bad zone falls back
})

test('Activity log from the console: oversight unless you administer the group', () => {
  const base = { id: 'g', name: 'G', timezone: 'Asia/Singapore', created_at: '', member_count: 0, admins: [], admin_pending: false, upcoming_games: 0, last_activity_at: null }
  assert.deepEqual(consoleLogGroup({ ...base, my_role: null }), { id: 'g', name: 'G', timezone: 'Asia/Singapore', role: 'player', default_capacity: 0 })
  assert.equal(consoleLogGroup({ ...base, my_role: 'admin' }).role, 'admin')
  assert.equal(isOversight({ my_role: null }), true)
  assert.equal(isOversight({ my_role: 'organiser' }), true)
  assert.equal(isOversight({ my_role: 'admin' }), false)
})

test('switching group in the header keeps platform admins on the console', async () => {
  const { routeAfterSwitch } = await import('../src/lib/selected-group.js')
  const g = { id: 'b', role: 'player' }
  assert.deepEqual(routeAfterSwitch({ name: 'platform' }, g, true), { name: 'platform' })
  assert.deepEqual(routeAfterSwitch({ name: 'platform-log', groupId: 'x' }, g, true), { name: 'platform-log', groupId: 'x' })
  assert.deepEqual(routeAfterSwitch({ name: 'platform' }, g, false), { name: 'home' })
})
