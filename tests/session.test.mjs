import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signOutScope, SIGN_OUT_SCOPES, isLostSessionError, SESSION_ENDED_FLAG, SESSION_ENDED_MESSAGE } from '../src/lib/session.js'

test('Sign out ends only this device; the all-devices option ends every session', () => {
  assert.equal(signOutScope(false), 'local')
  assert.equal(signOutScope(true), 'global')
  assert.deepEqual(SIGN_OUT_SCOPES, { device: 'local', all: 'global' })
})

test('a refused app function or dead token counts as a lost session', () => {
  for (const m of ['permission denied for function list_games', 'permission denied for table games', 'JWT expired',
    'Invalid JWT', 'Invalid Refresh Token: Refresh Token Not Found']) assert.equal(isLostSessionError(m), true, m)
})

test('ordinary errors are not treated as a lost session', () => {
  for (const m of ['', null, undefined, 'not_organiser', 'game_full', 'Failed to fetch', 'This sign-in link has expired',
    'duplicate key value violates unique constraint', 'Auth session missing!']) assert.equal(isLostSessionError(m), false, String(m))
})

test('the sign-in screen has a flag and message for a lost session', () => {
  assert.match(SESSION_ENDED_FLAG, /^pm:/)
  assert.match(SESSION_ENDED_MESSAGE, /signed out/)
})
