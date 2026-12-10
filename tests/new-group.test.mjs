import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normaliseGroupName, timezoneOptions, validateNewGroup, createdGroupOutcome } from '../src/lib/new-group.js'

const base = { name: 'Tampines Weekend Dinkers', timezone: 'Asia/Singapore', capacity: '16', adminMode: 'self', adminEmail: '' }

test('normalises names like the server', () => {
  assert.equal(normaliseGroupName('  SCB   Pickleball  Club '), 'SCB Pickleball Club')
  assert.equal(normaliseGroupName(null), '')
})

test('timezone list puts Singapore first and drops posix/right aliases', () => {
  const z = timezoneOptions(['Europe/London', 'posix/Asia/Tokyo', 'right/UTC', 'Asia/Singapore', 'Asia/Manila', 'Asia/Manila'])
  assert.deepEqual(z, ['Asia/Singapore', 'Asia/Manila', 'Europe/London'])
  assert.equal(timezoneOptions([])[0], 'Asia/Singapore')
})

test('valid input with me as admin', () => {
  const r = validateNewGroup({ ...base, name: '  Tampines   Weekend Dinkers ' })
  assert.equal(r.ok, true)
  assert.deepEqual(r.value, { name: 'Tampines Weekend Dinkers', timezone: 'Asia/Singapore', capacity: 16, adminEmail: null })
})

test('email is ignored when I am the admin, and lower-cased when someone else is', () => {
  assert.equal(validateNewGroup({ ...base, adminEmail: 'junk' }).value.adminEmail, null)
  const r = validateNewGroup({ ...base, adminMode: 'other', adminEmail: '  Kim@Example.COM ' })
  assert.equal(r.value.adminEmail, 'kim@example.com')
})

test('name checks: blank, too long, duplicate of one of my groups', () => {
  assert.ok(validateNewGroup({ ...base, name: '   ' }).errors.name)
  assert.ok(validateNewGroup({ ...base, name: 'x'.repeat(81) }).errors.name)
  assert.equal(validateNewGroup({ ...base, name: 'x'.repeat(80) }).ok, true)
  assert.match(validateNewGroup({ ...base, name: 'scb  pickleball club' }, ['SCB Pickleball Club']).errors.name, /already/)
})

test('capacity must be a whole number from 1 to 200', () => {
  for (const c of ['0', '201', '12.5', '', 'abc']) assert.ok(validateNewGroup({ ...base, capacity: c }).errors.capacity, c)
  for (const c of ['1', '200', 8]) assert.equal(validateNewGroup({ ...base, capacity: c }).ok, true)
})

test('timezone and email checks', () => {
  assert.ok(validateNewGroup({ ...base, timezone: '' }).errors.timezone)
  assert.ok(validateNewGroup({ ...base, timezone: 'posix/Asia/Singapore' }).errors.timezone)
  assert.ok(validateNewGroup({ ...base, adminMode: 'other', adminEmail: '' }).errors.adminEmail)
  assert.ok(validateNewGroup({ ...base, adminMode: 'other', adminEmail: 'kim@example' }).errors.adminEmail)
  assert.ok(validateNewGroup({ ...base, adminMode: 'other', adminEmail: `${'a'.repeat(250)}@b.co` }).errors.adminEmail)
})

test('outcome: open the group only when I am its admin', () => {
  assert.equal(createdGroupOutcome({ name: 'A', admin_status: 'self' }).open, true)
  const assigned = createdGroupOutcome({ name: 'A', admin_status: 'assigned' })
  assert.equal(assigned.open, false); assert.match(assigned.detail, /now its admin/)
  const pending = createdGroupOutcome({ name: 'A', admin_status: 'pending', pending_admin: 'k***@example.com' })
  assert.equal(pending.open, false); assert.match(pending.detail, /k\*\*\*@example\.com will become its admin/); assert.match(pending.detail, /No email is sent/)
})
