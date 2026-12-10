import { test } from 'node:test'
import assert from 'node:assert/strict'
import { selectedGroupKey, readSelectedGroup, resolveSelectedGroup, groupForRoute, gamesInGroup, routeAfterSwitch, gamesForScope, defaultGamesScope, canViewActivityLog, isPlatformLogView, SELECTED_GROUP_PREFIX, gamesScopeKey, readGamesScope, GAMES_SCOPE_PREFIX }
  from '../src/lib/selected-group.js'

const A = { id: '11111111-1111-4111-8111-111111111111', name: 'Alpha', role: 'player' }
const B = { id: '22222222-2222-4222-8222-222222222222', name: 'Bravo', role: 'admin' }
const C = '33333333-3333-4333-8333-333333333333'

test('the saved choice is kept per user', () => {
  assert.equal(selectedGroupKey('u1'), SELECTED_GROUP_PREFIX + 'u1')
  assert.notEqual(selectedGroupKey('u1'), selectedGroupKey('u2'))
})
test('only a well-formed group id is read back', () => {
  assert.equal(readSelectedGroup(B.id), B.id)
  assert.equal(readSelectedGroup(B.id.toUpperCase()), B.id)
  for (const bad of [null, undefined, '', 'not-a-uuid', '<script>', B.id + 'x']) assert.equal(readSelectedGroup(bad), null)
})
test('the saved group is used while the user is still a member', () => {
  assert.equal(resolveSelectedGroup([A, B], B.id), B)
})
test('falls back to the first group when nothing is saved or the saved group is gone', () => {
  assert.equal(resolveSelectedGroup([A, B], null), A)
  assert.equal(resolveSelectedGroup([A, B], C), A)
  assert.equal(resolveSelectedGroup([B], A.id), B)
})
test('no groups means no selection', () => {
  assert.equal(resolveSelectedGroup([], A.id), null)
  assert.equal(resolveSelectedGroup(null, A.id), null)
})
test('header group: selected group off game pages, the game\'s group on its page, none for a group you are not in', () => {
  assert.equal(groupForRoute([A, B], A, null), A)
  assert.equal(groupForRoute([A, B], A, undefined), A)
  assert.equal(groupForRoute([A, B], A, B.id), B)
  assert.equal(groupForRoute([A, B], A, C), null)
})
test('games list shows only the selected group', () => {
  const games = [{ id: 'g1', group_id: A.id }, { id: 'g2', group_id: B.id }, { id: 'g3', group_id: A.id }]
  assert.deepEqual(gamesInGroup(games, A.id).map(g => g.id), ['g1', 'g3'])
  assert.deepEqual(gamesInGroup(games, B.id).map(g => g.id), ['g2'])
  assert.deepEqual(gamesInGroup(games, C), [])
  assert.deepEqual(gamesInGroup(null, A.id), [])
  assert.deepEqual(gamesInGroup(games, null), [])
})
test('switching group: game pages go to Games, Members stays, Activity log stays only for admins', () => {
  const home = { name: 'home' }
  for (const r of [{ name: 'home' }, { name: 'game', gameId: 'x' }, { name: 'edit-game', gameId: 'x' }, { name: 'new-game' }])
    assert.deepEqual(routeAfterSwitch(r, B), home)
  for (const r of [{ name: 'members' }, { name: 'profile' }, { name: 'privacy' }, { name: 'faq' }]) assert.deepEqual(routeAfterSwitch(r, A), r)
  assert.deepEqual(routeAfterSwitch({ name: 'activity' }, B), { name: 'activity' })
  assert.deepEqual(routeAfterSwitch({ name: 'activity' }, A), home)
  assert.deepEqual(routeAfterSwitch({ name: 'activity' }, { role: 'organiser' }), home)
  assert.deepEqual(routeAfterSwitch(null, A), home)
})
test('My games shows every group only for members of several groups', () => {
  const games = [{ id: 'g1', group_id: A.id }, { id: 'g2', group_id: B.id }]
  assert.deepEqual(gamesForScope(games, 'all', A.id, 2).map(g => g.id), ['g1', 'g2'])
  assert.deepEqual(gamesForScope(games, 'all', A.id, 1).map(g => g.id), ['g1'])
  assert.deepEqual(gamesForScope(games, 'group', B.id, 2).map(g => g.id), ['g2'])
  assert.deepEqual(gamesForScope(null, 'all', A.id, 2), [])
})
test('My games is the default only for members of several groups', () => {
  assert.equal(defaultGamesScope(2), 'all'); assert.equal(defaultGamesScope(5), 'all')
  assert.equal(defaultGamesScope(1), 'group'); assert.equal(defaultGamesScope(0), 'group')
})

test('FR-013 phase 5: platform admins see the log tab and stay on the log when switching', () => {
  const admin = { role: 'admin' }, player = { role: 'player' }, organiser = { role: 'organiser' }
  assert.equal(canViewActivityLog(admin), true); assert.equal(canViewActivityLog(player), false)
  assert.equal(canViewActivityLog(organiser), false); assert.equal(canViewActivityLog(null, true), false)
  assert.equal(canViewActivityLog(player, true), true); assert.equal(canViewActivityLog(player, null), false)
  assert.equal(isPlatformLogView(player, true), true); assert.equal(isPlatformLogView(admin, true), false)
  assert.equal(isPlatformLogView(player, false), false); assert.equal(isPlatformLogView(undefined, true), false)
  assert.deepEqual(routeAfterSwitch({ name: 'activity' }, player, true), { name: 'activity' })
  assert.deepEqual(routeAfterSwitch({ name: 'activity' }, player, false), { name: 'home' })
  assert.deepEqual(routeAfterSwitch({ name: 'activity' }, null, true), { name: 'home' })
  assert.deepEqual(routeAfterSwitch({ name: 'game', gameId: 'x' }, admin, true), { name: 'home' })
})

test('FR-003: a game link that changes the shown group says so, once and only when it matters', async () => {
  const { linkSwitchNotice } = await import('../src/lib/selected-group.js')
  const gs = [{ id: 'a', name: 'SCB Pickleball Club' }, { id: 'b', name: 'Tampines Weekend Dinkers' }]
  assert.equal(linkSwitchNotice(gs, 'a', 'b'), "Now showing Tampines Weekend Dinkers, this game's group.")
  assert.equal(linkSwitchNotice(gs, 'b', 'b'), null)
  assert.equal(linkSwitchNotice(gs.slice(0, 1), 'x', 'a'), null)
  assert.equal(linkSwitchNotice(gs, 'a', 'zzz'), null)
  assert.equal(linkSwitchNotice(gs, 'a', 'b', 'b'), null)
  assert.equal(linkSwitchNotice(gs, 'a', null), null)
  assert.equal(linkSwitchNotice(null, 'a', 'b'), null)
})

test('FR-003: invite and join messages name the group', async () => {
  const { inviteWelcome, joinedFromLinkMessage } = await import('../src/lib/selected-group.js')
  assert.equal(inviteWelcome(false, 'Tampines Weekend Dinkers'), "Welcome — you've joined Tampines Weekend Dinkers.")
  assert.equal(inviteWelcome(true, 'SCB Pickleball Club'), "You're already in SCB Pickleball Club. Showing its games.")
  assert.equal(inviteWelcome(false, null), "Welcome — you've joined the group.")
  assert.equal(joinedFromLinkMessage('playing', 3, 'Tampines'), "You've joined Tampines — you're playing, #3.")
  assert.equal(joinedFromLinkMessage('waitlist', 2, 'Tampines'), "You've joined Tampines — you're on the waitlist, #2.")
  assert.equal(joinedFromLinkMessage('playing', 1, null), "You're playing, #1.")
})

test('games scope is saved per user and only known values are read back', () => {
  assert.equal(gamesScopeKey('u1'), GAMES_SCOPE_PREFIX + 'u1')
  assert.notEqual(gamesScopeKey('u1'), gamesScopeKey('u2'))
  assert.notEqual(gamesScopeKey('u1'), selectedGroupKey('u1'))
  assert.equal(readGamesScope('group'), 'group'); assert.equal(readGamesScope('all'), 'all')
  for (const bad of [null, undefined, '', 'ALL', 'mine', '{"x":1}']) assert.equal(readGamesScope(bad), null)
})
