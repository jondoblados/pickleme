import { supabase } from './supabase'
import { isLostSessionError, NO_ACCESS_MESSAGE, SESSION_ENDED_FLAG } from './session.js'
const MESSAGES: Record<string, string> = {
  not_signed_in: 'Please sign in again.',
  account_not_found: 'This account no longer exists. Please sign in again with your email.',
  not_member: 'You are not a member of this group yet. Ask an organiser for the group invite link.',
  forbidden: 'Only organisers can do that.',
  game_not_found: 'That game no longer exists.',
  game_cancelled: 'This game has been cancelled.',
  cancel_reason_required: 'Add a short note for players explaining why the game is cancelled (at least 3 characters).',
  cancel_reason_too_long: 'Keep the cancellation note to 200 characters.',
  invalid_cancel_reason: 'Choose a reason from the list.',
  game_not_cancelled: 'This game is not cancelled.',
  registration_closed: 'Registration is closed for this game.',
  game_started: 'This game has already started, so new sign-ups are closed.',
  game_finished: 'This game has finished.',
  game_full_started: 'This game has started and every place is taken.',
  not_registered: 'You are not on the list for this game.',
  display_name_required: 'Please choose a display name first.',
  invalid_display_name: 'Display names must be 1–40 characters.',
  invalid_times: 'The end time must be after the start time.',
  capacity_below_attendees: 'Capacity cannot be lower than the number of players already confirmed.',
  invite_invalid: 'That invite link is not valid.',
  invite_revoked: 'That invite link has been turned off. Ask an organiser for a new one.',
  invite_expired: 'That invite link has expired. Ask an organiser for a new one.',
  invite_used_up: 'That invite link has reached its limit. Ask an organiser for a new one.',
  only_cancelled_games: 'Only cancelled games can be deleted. Cancel the game first.',
  invite_inactive: 'That invite link is no longer active.',
  invite_not_copyable: 'This link was created before copying was available. Create a new link instead.',
  invalid_group_name: 'Group names must be 1–80 characters.',
  group_name_taken: 'A group with this name already exists. Choose another name.',
  invalid_timezone: 'Choose a timezone from the list.',
  invalid_capacity: 'The default player limit must be a whole number from 1 to 200.',
  invalid_email: 'Enter a valid email address for the first admin.',
  invalid_invite_settings: 'Invite settings are out of range.',
  cannot_change_own_role: 'You cannot change your own role.',
  member_not_found: 'That member was not found.',
  verified_email_required: 'Please confirm your email address with the code or link from your sign-in email before joining.',
  attendance_unavailable: 'Attendance opens when the game starts, and is not available for cancelled games.',
  no_show_after_game_only: 'No-shows can be recorded only after the game ends.',
  not_expected_player: 'That player was not on the playing list when the game started.',
  invalid_attendance_status: 'That attendance option is not valid.',
  invalid_date_range: 'Choose a valid date range of up to one year.',
  resend_too_soon: 'A confirmation email was sent to this person in the last 10 minutes. Please wait before sending another.',
  pending_signup_not_found: 'This person has already confirmed, or is no longer waiting to join this group.',
  already_confirmed: 'This person has already confirmed their email.',
  weather_location_required: 'Add a location to this game before setting up weather.',
  invalid_weather_venue: 'Choose an address from the search results, or enter a valid address and coordinates.',
  invalid_weather_source: 'Choose Open-Meteo or NEA/MSS as the weather source.',
  invalid_nea_area: 'Choose one of the NEA forecast areas from the list.',
  weather_venue_required: 'Confirm the venue address before choosing a forecast area.',
  invalid_request: 'Something went wrong. Please refresh and try again.',
  invalid_visibility: 'Choose when players can see this game.',
  cannot_hide_game_with_players: 'Players have already joined this game, so it cannot be hidden again.',
  invalid_fee: 'Enter a court fee between SGD 0.01 and SGD 9,999.99, or leave it blank.',
  invalid_currency: 'Court fees are in SGD for now.',
  invalid_payee: 'Choose who players pay.',
  invalid_paynow_mobile: 'Enter a Singapore mobile number registered for PayNow (8 digits starting with 8 or 9).',
  invalid_payee_name: 'Enter the name of the person players pay (up to 60 characters).',
  confirmation_not_needed: 'This game has no court fee, so there is nothing to confirm.',
  not_playing: 'Only players on the playing list can confirm a slot.',
  confirmation_not_open: 'Slot confirmation opens at midnight on the day of the game.',
  confirmation_closed: 'Slot confirmation closed when the game started.',
  invalid_mobile: 'Enter a mobile number with its country code, as used in WhatsApp.',
  send_failed: 'The confirmation email could not be sent right now. Please try again later.',
  over_email_send_rate_limit: 'PickleMe has reached its email limit for now. Please try again in about an hour.',
}

export function friendlyError(e: unknown): string {
  const code = (e && typeof e === 'object' && 'code' in e) ? String((e as { code: unknown }).code) : ''
  if (code === 'over_email_send_rate_limit') {
    return 'PickleMe has reached its sign-in email limit for now. Please try again in about an hour, or ask an organiser.'
  }
  if (code === 'over_request_rate_limit') return 'Too many attempts from this device. Please wait a few minutes and try again.'
  const raw = (e && typeof e === 'object' && 'message' in e) ? String((e as { message: unknown }).message) : String(e)
  if (isDeletedAccount(raw)) { endDeletedSession(); return MESSAGES.account_not_found }
  if (MESSAGES[raw]) return MESSAGES[raw]
  if (isLostSessionError(raw)) { void checkLostSession(); return NO_ACCESS_MESSAGE }
  if (/failed to fetch|network/i.test(raw)) return 'Connection problem — check your internet and try again. Nothing was changed.'
  if (/email rate limit/i.test(raw)) return 'PickleMe has reached its sign-in email limit for now. Please try again in about an hour, or ask an organiser.'
  if (/for security purposes|after \d+ seconds/i.test(raw)) return 'Please wait a minute before requesting another link.'
  if (/rate limit|too many/i.test(raw)) return 'Too many attempts. Please wait a few minutes and try again.'
  if (/expired|invalid.*(token|otp)|otp.*(expired|invalid)/i.test(raw)) return 'This sign-in link has expired or was already used. Request a new one below.'
  return raw || 'Something went wrong. Please try again.'
}

// A browser can keep a sign-in session for up to an hour after its account was deleted.
// When the server reports that, sign out and explain on the sign-in screen.
export const DELETED_ACCOUNT_FLAG = 'pm:account-removed'
export function isDeletedAccount(raw: string) {
  return raw === 'account_not_found' || /profiles_user_id_fkey|user_not_found|user from sub claim in jwt does not exist/i.test(raw)
}
export function endDeletedSession() {
  try { sessionStorage.setItem(DELETED_ACCOUNT_FLAG, '1') } catch { /* private mode */ }
  void endSessionHere()
}

// A browser can also lose its session without noticing, for example after "Sign out on all devices"
// on another phone or computer. Requests then reach the server without a sign-in and are refused.
// Confirm the session is really gone, then sign out on this device and explain on the sign-in screen.
let checkingSession = false
export async function checkLostSession() {
  if (checkingSession) return
  checkingSession = true
  try {
    const { data } = await supabase.auth.getSession()
    let lost = !data.session
    if (!lost) {
      const { error } = await supabase.auth.getUser()
      const status = (error as { status?: number } | null)?.status
      lost = !!error && (status === 401 || status === 403)
    }
    if (!lost) return
    try { sessionStorage.setItem(SESSION_ENDED_FLAG, '1') } catch { /* private mode */ }
    await endSessionHere()
  } finally { checkingSession = false }
}

// Sign out on this device. If the library can't (its session is already dead on the server, so it
// returns an error and keeps the stored tokens), clear the stored sign-in ourselves and reload.
export async function endSessionHere() {
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (!error) return
  clearStoredSession()
  window.location.replace(window.location.pathname)
}
export function clearStoredSession() {
  const key = (supabase.auth as unknown as { storageKey?: string }).storageKey
  if (!key) return
  for (const k of [key, `${key}-user`, `${key}-code-verifier`]) { try { localStorage.removeItem(k) } catch { /* private mode */ } }
}
