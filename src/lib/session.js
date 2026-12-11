// Sign-out scopes and lost-session detection.
// "Sign out" ends only this device's session; "Sign out on all devices" ends every session for the account.

export const SIGN_OUT_SCOPES = { device: 'local', all: 'global' }
export function signOutScope(everywhere) { return everywhere ? SIGN_OUT_SCOPES.all : SIGN_OUT_SCOPES.device }

// Set before signing out a lost session so the sign-in screen can explain what happened.
export const SESSION_ENDED_FLAG = 'pm:session-ended'
export const SESSION_ENDED_MESSAGE = 'You were signed out, possibly from another device. Enter your email to sign in again.'
export const NO_ACCESS_MESSAGE = "You don't have access to this. Refresh the page and try again."

// Errors that mean the request reached the server without a working sign-in. The app's own
// functions are granted to signed-in users only, so a refused function call while the app
// thinks it is signed in means the browser has quietly lost its session.
export function isLostSessionError(raw) {
  if (!raw) return false
  return /permission denied for (function|table|schema)|jwt expired|invalid jwt|refresh token not found|invalid refresh token/i.test(String(raw))
}
