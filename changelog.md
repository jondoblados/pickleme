# Changelog

All notable work on PickleMe, newest first. Phases refer to the PickleMe Implementation Plan (18 Oct 2026).

## [Unreleased] — New address in emails and README

PickleMe moved to `https://pickleme.app/` on 2026-12-31. Text change only, no app or database change.

### Changed
- The footers of both sign-in emails show `pickleme.app`. Supabase keeps its own copy, so paste
  `supabase/templates/magic_link.html` and `confirm_signup.html` into the dashboard for this to take effect.
- README lists the new live address and Supabase URL settings.

## [Unreleased] — Ready for pickleme.app

App and deploy change only, no database change. Players see no difference until the domain is switched on.

### Changed
- The production build uses relative asset paths and works out its own address, so one build runs at both
  `jon.doblados.net/pickleme/` and `pickleme.app/`. Game, invite and sign-in links use whichever address is open.
- Unknown paths now go to the app root with the query string kept (`public/404.html`), instead of loading a copy of the app.
- `admin-resend-verification` accepts requests from `https://pickleme.app` as well as the current site (needs redeploying).
- Cutover steps are in `docs/pickleme-app-migration.md`.

## [Unreleased] — Per-device sign-out and lost-session handling

App change only, no database change.

### Fixed
- **"permission denied for function list_games" after being signed out elsewhere.** Signing out on one device (or
  switching accounts there) ended the account's sessions on every device. Other devices kept showing the app and sent
  requests without a sign-in until you signed out and back in. PickleMe now notices when its session has gone, signs
  out on that device and shows "You were signed out, possibly from another device." on the sign-in screen. This also
  works when the page is reopened later, and when the auth library can't sign out a session that's already dead.

### Changed
- **Sign out** on the tab with your name now ends the session on that device only.
- New **Sign out on all devices** option on the same tab, with a confirmation step, ends every session for the account.
- Privacy policy and FAQ explain the two options.
- Helpers in `src/lib/session.js`; tests `tests/session.test.mjs` (4/4, 102 unit tests in total), added to the FR-012 workflow.

## [Unreleased] — Row-level security on private tables

Database-only hardening. No change for players, organisers or admins. Applied to production on 2026-12-11.

### Security
- Migration `20261211000025_private_rls.sql` turns on row-level security for the seven `private` tables that had it off:
  `bootstrap_admins`, `invite_tokens`, `nea_areas`, `nea_fetches`, `pending_signup_dismissals`, `verification_resends`
  and `weather_fetches`. No policies are added and RLS is not forced, so the app's security-definer functions and the
  scheduled jobs (which run as the table owner) work as before, while any direct access by app roles is denied.
- Tests `supabase/tests/private_rls.sql` (13/13): RLS on for every private table, no policies or app-role grants, and real
  invite, pending sign-up, NEA area, weather and platform console calls still working. Added to the FR-013 workflow.

## [Unreleased] — FR-023 Platform console (multiple groups, phase 7)

Database and app change. Group admins and players see no change apart from the privacy policy and FAQ wording.
Migration applied to production on 2026-12-11. Two unused pending-admin entries for SCB Pickleball Club (both emails
already had accounts) were removed from `private.bootstrap_admins` the same day, so SCB doesn't show a pending first admin.

### Added
- **Platform console** for platform admins (`?view=platform`), opened from **Open platform console** on Profile. Lists every
  group with admins, pending first admin, member and upcoming-game counts, created date, last activity and your own role.
- **Any group's Activity log from the console**, including groups you're not in. Read-only and recorded as
  **Platform admin viewed log** unless you administer the group. Groups you belong to also get **Switch to this group**.
- Migration `20261211000024_platform_groups.sql`: `public.list_platform_groups()`, platform admins only, oversight
  metadata only, writes nothing. Tests `supabase/tests/platform_groups.sql` (18/18), added to the FR-013 workflow.
- Helpers in `src/lib/platform-console.js`; tests `tests/platform-console.test.mjs` (6/6, 98 unit tests in total).

### Changed
- The Profile **Platform admin** card has **Open platform console** and **Create a group**.
- Switching group in the header keeps platform admins on the console.
- Privacy policy (updated 11 December 2026) and FAQ: the operator sees a list of all groups with member counts, admins'
  names and upcoming games, but not emails.

## [Unreleased] — FR-002 remember This group / All my groups

App change only; no database change.

### Changed
- The Games page now remembers **This group** or **All my groups** across visits, per user on this device, like the selected
  group. Picking a group in the header still switches to This group, and that is remembered too. With nothing saved, members
  of several groups start on All my groups.
- Helpers `gamesScopeKey` and `readGamesScope` in `src/lib/selected-group.js`; tests `tests/selected-group.test.mjs`
  (14/14 pass, 92 unit tests in total).

## [Unreleased] — FR-003 Group-aware invites and game links (multiple groups, phase 6)

App-only change; no migration.

### Changed
- **Invite links open the group you joined.** After redeeming an invite the app selects that group and shows This group,
  with "Welcome — you've joined <group>." (or "You're already in <group>. Showing its games.").
- **Game links say when they switch group.** Opening a game from another of your groups shows "Now showing <group>, this
  game's group." once. No notice when nothing changed or you're in one group.
- **Joining from a game link names the group:** "You've joined <group> — you're playing, #3." (or on the waitlist).
- **WhatsApp game message and roster caption** include a `Group: <name>` line after the title.
- Helpers `linkSwitchNotice`, `inviteWelcome`, `joinedFromLinkMessage` in `src/lib/selected-group.js` with tests.

## [Unreleased] — FR-013 Activity log for platform admins (multiple groups, phase 5)

Database and app change. Group admins see no change apart from the new **Platform admin viewed log** entries.

### Added
- **Platform admins can read the selected group's Activity log.** It is read-only, CSV export is hidden, and a banner says
  the visit is recorded. Group admins keep seeing only the groups they administer.
- **Platform admin viewed log** entries in that group's log, at most once per platform admin and group every 30 minutes.
  Platform admins who are that group's admin act as group admins and aren't recorded.
- Migration `20261210000023_platform_log_access.sql`: new `private.require_log_access`, used by `list_activity_log` and
  `activity_filter_options` (now VOLATILE; arguments and results unchanged). Tests `supabase/tests/platform_log_access.sql`
  (21/21 pass).

### Changed
- Switching groups keeps platform admins on the Activity log and resets the log view.
- Privacy policy (updated 10 December 2026) and FAQ: the PickleMe operator can read any group's log for support and
  oversight, read-only, and each visit is shown in the log.
- Unit tests 89/89; Activity log browser tests 9/9 (two new platform admin cases).

## [Unreleased] — FR-001 Create group form (multiple groups)

App change only; uses the `create_group` function that is already live. Only platform admins see it.

### Added
- **Create a group** for platform admins, from a card on the Profile page (or the empty "You're signed in" screen).
  The form takes the group name, timezone, default player limit and first admin (Me, or Someone else by email), checks
  them before sending, and shows the server's errors (for example a duplicate name) next to the field.
- Choosing **Me** opens the new group on Members & invites so you can invite people. For **Someone else** it confirms who
  the admin is, or that a new email becomes admin at first sign-in (masked; no email is sent).
- Route `?view=new-group`; helpers in `src/lib/new-group.js`; tests `tests/new-group.test.mjs` (8/8 pass, 88 unit tests in
  total); review harness `tests/new-group.harness.html`.

## [Unreleased] — FR-002 group switcher and My games (multiple groups, phase 4)

App change only; no database change. Members of one group see no change.

### Added
- **Group picker in the header** for members of several groups. Switching returns to Games from game pages, keeps Members,
  and keeps the Activity log only if you're an admin of the new group.
- **My games.** The Games page offers **This group** and **All my groups**. All my groups lists upcoming (or past) games from
  every group you're in, each labelled with its group, and is the default for members of several groups. Picking a group in
  the header switches to This group for that group. New game appears only in This group.
- Helpers `routeAfterSwitch` and `gamesForScope` in `src/lib/selected-group.js`; tests `tests/selected-group.test.mjs`
  (10/10 pass); review harness `tests/switcher.harness.html`.

## [Unreleased] — FR-002 selected group (multiple groups, phase 3)

App change only; no database change. Nothing visible changes for someone in one group.

### Changed
- **The app remembers your group.** The group you're viewing is saved per user on this device, replacing the fixed first
  group (`me.groups[0]`). If the saved group is no longer one of yours, the app uses your first group by name.
- **Opening a game selects its group** when you're a member, so Games and Members follow it afterwards. On a game from a
  group you're not in, no group name or admin tabs show, as before.
- **Games list shows only the selected group's games.** `list_games` returns games from all your groups; the list now filters
  by group in the app.
- New helper `src/lib/selected-group.js`; tests `tests/selected-group.test.mjs` (7/7 pass), now run in CI.

## [Unreleased] — Fix: group rename entries in the activity log

Database change, live in production (2026-12-10).

### Fixed
- **Group rename entries showed no names.** `rename_group` logged `{from, to}` while the activity log read
  `{old_name, new_name}`. Renames now log `{old_name, new_name}`, and the activity log shows them as a **group_name** change
  (before and after), including earlier entries logged the old way. No stored events changed.
- Migration `20261210000022_rename_group_log.sql`; tests `supabase/tests/rename_group.sql` (16/16 pass).

## [Unreleased] — FR-001 create group (multiple groups, phase 2)

Database change, live in production (2026-12-10). No visible change in the app until the form ships (phase 7).

### Added
- **`create_group(name, timezone, default player limit, admin email)`** for platform admins only. Checks the name (1-80
  characters, unique ignoring capitals and spaces), timezone, player limit (1-200) and email. The first admin is the creator
  (no email), an existing account (assigned at once) or a new email (made admin at first sign-in). Logged as **Created group**,
  with only a masked email for a pending admin.
- Migration `20261210000021_create_group.sql`; tests `supabase/tests/create_group.sql` (27/27 pass).

### Changed
- `private.bootstrap_admins` is keyed by (email, group), so one email can be the pending admin of several groups.

## [Unreleased] — FR-023 platform admin role (multiple groups, phase 1)

Database-only change; no visible change in the app. The migration and seed are live in production (2026-12-10).

### Added
- **Platform admin role.** Table `private.platform_admins` (RLS on, no direct access for `anon` or `authenticated`),
  check `private.is_platform_admin()` and app call `public.am_i_platform_admin()` (signed-in users only).
- Migration `20261210000020_platform_admin_role.sql`; rollout file `supabase/rollout/fr023_seed_platform_admin.sql`
  (adds Jon as the first platform admin); tests `supabase/tests/platform_admin_role.sql` (13/13 pass).

## [0.15.0] — 2026-12-01 — FR-022 official NEA/MSS weather forecasts

### Added
- **Weather source per group.** Admins choose **Open-Meteo** (default) or **NEA / MSS official forecast** in
  **Weather forecast source** on the Members tab, and can switch back at any time. Changes are recorded in the activity log.
- **Forecast area per venue.** With the NEA source, organisers confirm the venue's NEA forecast area (one of 47). PickleMe
  suggests the nearest area to the venue's coordinates; **Change area** overrides it. Each area maps to one of NEA's five
  24-hour regions.
- **NEA/MSS forecast card.** The day before the game: Singapore's four-day outlook for the game date. On the game day: the
  two-hour forecast for the venue's area from two hours before the start, the 24-hour regional forecast for any part of the game
  it doesn't cover, a lightning reminder for thundery forecasts, issued and checked times, and out-of-date warnings.
  Attributed to NEA / Meteorological Service Singapore via data.gov.sg under the Singapore Open Data Licence.
- **`weather-fetch-nea` edge function** fetching the two-hour (every 15 minutes), 24-hour (hourly) and four-day (every 6 hours)
  feeds once for all groups, only while a game at a venue with an NEA area is in its forecast window. Scheduled by `pg_cron` job
  `pickleme-weather-fetch-nea` (`8,23,38,53 * * * *`). Uses the `DATA_GOV_SG_API_KEY` secret.
- Migration `20261113000019_nea_weather.sql` (`set_weather_source`, `set_weather_venue_area`, `list_nea_areas`;
  `get_game_weather` returns `source` and dispatches to Open-Meteo or NEA). Tests `supabase/tests/nea_weather.sql`,
  `tests/weather-fetch-nea.test.mjs`, `tests/nea-areas.test.mjs`, `tests/nea-view.test.mjs`; review harnesses
  `tests/nea-settings.harness.html` and `tests/nea-card.harness.html`. Rollout file `supabase/rollout/fr022_enable_nea_schedule.sql`.

### Changed
- Privacy policy: NEA/MSS via data.gov.sg added as a service provider (receives no venue or personal details).
- FAQ: how each weather source works and how to choose one.

## [0.14.0] — 2026-11-13 — FR-021 scheduled games and court booking fees

The migration and the updated `send-promotions` function are live.

### Added
- **Scheduled visibility.** When creating or editing a game, organisers choose **Visible now** (default), **1 week before**
  or **2 weeks before** the start. Until then only organisers and admins can see the game, including through shared links;
  it appears automatically. Organisers see a "Hidden until" label.
- **Court booking fee.** Organisers can add a total fee in SGD at creation or later, paid by PayNow to the organiser
  (default) or another nominated Singapore mobile number. Courts are booked outside PickleMe.
- **Cost line everywhere a game is published:** games list, game page, shared preview, WhatsApp message, roster image and
  caption, and promotion emails show the total and the per-player share based on current sign-ups.
- **Fee notice.** Players who joined before a fee was added or changed see an in-app notice with the old and new amounts.
- **Game-day slot confirmation.** From midnight on the game day until the start, players in paid games confirm with a
  mobile number (any country code). Only organisers and admins see the numbers, for that game only; they're deleted
  30 days after the game. Organisers see confirmed and pending players.
- Migration `20261113000018_scheduled_games_fees.sql`; tests `supabase/tests/scheduled_games_fees.sql`,
  `tests/fees.test.mjs`, roster-image test; review harness `tests/fees.harness.html`. New CI job applies the full
  migration chain with `supabase/tests/extension_stubs.sql`.

### Changed
- `create_game` and `update_game` take a visibility argument.
- Activity log records fee changes (amounts only, no phone numbers).
- Privacy policy and FAQ: fees, PayNow and slot confirmation numbers.

## [0.13.0] — 2026-11-10 — FR-019 cancellation reasons

### Added
- **A reason is required to cancel a game.** **Cancel game…** opens a short form: pick a reason (Rain / wet courts,
  Lightning risk, Venue unavailable, Not enough players, Organiser unavailable, or Other), adjust the note (3–200
  characters), then confirm. The database enforces this, so no client can cancel without a reason.
- **Cancellation note for players.** The game page shows a blue information note with the reason, who wrote it with their
  role, and when, instead of the red Cancelled pill. The games list shows an information label with the reason. The WhatsApp
  message, roster image and caption include "Note from Name (Role): reason".
- **Edit note / Add a reason** for organisers and admins on cancelled games, including games cancelled before this release.
- Activity log: the reason is recorded with **Cancelled game**; edits are recorded as **Edited cancellation note** with before and after.
- Migration `20261110000017_cancel_reasons.sql` (`cancel_game`, `update_cancel_reason`; `get_game` and `list_games` return the note).
  Tests `supabase/tests/cancel_reasons.sql`, `tests/cancel-reasons.test.mjs`, roster-image test; review harness `tests/cancel-note.harness.html`.

### Changed
- `set_game_status` no longer accepts `cancelled`; use `cancel_game`.
- FAQ: how to cancel a game.

## [0.12.0] — 2026-11-09 — FR-018 roster image with avatars

### Changed
- **Roster image** redesigned: avatar circles with names in three columns, numbered in signup order. Open places are dashed
  circles labelled `#10`, `#11`, ... A separate Waitlist section appears only when someone is waitlisted and lists exactly
  those players (`WL1`, `WL2`, ...). The header shows the PickleMe pickleball icon and the same wordmark as the app header (Bricolage Grotesque, "Pickle" in white, "Me" in lime).
- The rest of the image uses the app's fonts too: Bricolage Grotesque for the game title and section headings, Figtree
  for names and other text. If the fonts can't load within 3 seconds, the image uses the system font.
- Players' profile photos appear in the roster image where set, otherwise initials on their colour. A photo that can't be
  loaded within 6 seconds falls back to initials.
- Names and titles wrap at word boundaries; names longer than two lines end with an ellipsis.
- Privacy policy, FAQ and profile photo note updated: profile photos now appear in shared roster images.

## [0.11.0] — 2026-11-07 — FR-017 game weather

The database and forecast function are live. The hourly schedule stays off until a test fetch with a real venue succeeds.

### Added
- Weather card on the game page from the day before a game: a full-day overview of the game date, then on the game day an hourly
  view from one hour before the start until one hour after the end (Open-Meteo, refreshed hourly).
- Organisers and admins can set up a venue for a game's location with OneMap address search or coordinates; every game in the
  group with the same location uses it. Changes are recorded in the activity log.
- `weather-fetch` Edge Function, `game_weather` migration, database tests and CI checks.

### Changed
- Privacy policy lists Open-Meteo and OneMap; FAQ explains the forecast.

## [0.10.0] — 2026-10-28 — FR-016 profile photos

### Added
- **Optional profile photo** under the tab with your name: choose, drag and zoom to a circle, save, change or remove.
  The browser crops to 512×512 and re-encodes to WebP (JPEG fallback), which strips EXIF/GPS. Max 300 KB stored.
- Photos (or initials on a colour from the user ID) on member lists, game rosters, invite and game-link join lists, and the activity log.
  Roster images stay text-only.
- Private `avatars` storage bucket. Only the owner can upload or delete; only people who share a group with the owner can read.
  Shown through signed URLs that expire after an hour, requested in batches and cached.
- Weekly Edge Function `avatar-cleanup` removes files no profile references (failed deletes, closed accounts).
- Migration `20261027000015_profile_avatars.sql`; tests `supabase/tests/profile_avatars.sql`, `tests/avatar.test.mjs`.

### Changed
- Privacy policy (28 October 2026) and FAQ: profile photos, who can see them, storage in Singapore, retention and deletion.

## [0.9.1] — 2026-10-27 — Activity log names for group-link joins

### Fixed
- **Activity log showed "System or unknown" for people who joined from a group link.** The invite was redeemed before the new
  user had saved a name, so the log stored no name. The invite is now redeemed after the name screen, and saving a first name
  fills in that user's earlier unnamed entries (matched by user ID).
- Existing affected entries repaired by user ID with the person's current profile name, labelled **(current name)**.

### Changed
- **Performed by** distinguishes **Name (self)**, a member acting on someone else, and **System**. Waitlist promotions are
  recorded as system actions with the person whose action triggered them ("System (triggered by …)"). Same labels in the CSV.
- Name screen tells invited users they will join the group after continuing.
- FAQ and privacy policy wording for the activity log; FR-014 and FR-015 marked Implemented.
- Migration `20261027000014_activity_join_names.sql`; tests `supabase/tests/activity_join_names.sql` (+ seed of pre-fix history).

## [0.9.0] — 2026-10-27 — Unconfirmed sign-ups for admins (FR-015)

### Added
- **Members & invites → Waiting for email confirmation** (admins only): people who asked to sign in from this group's game or invite
  link but haven't confirmed, with a partly hidden email, where they came from, and **Resend email** (once per 10 minutes) / **Dismiss**.
- **Not confirmed** badge next to members whose email isn't confirmed (admins only).
- Activity log actions: *Resent confirmation email*, *Dismissed unconfirmed sign-up* (affected player shows the masked email).
- Edge Function `admin-resend-verification`; migration `20261027000013_pending_signups.sql`; tests `supabase/tests/pending_signups.sql`.

### Changed
- Privacy policy (dated 27 October 2026): sign-in codes, where sign-in started, masked email shown to admins, group activity log,
  roster images, unconfirmed sign-up and activity log retention.
- FAQ: roster image, activity log, helping someone who can't confirm, work-email filtering, invite-join steps.
- Invite WhatsApp message now mentions the 6-digit code.
- `feature-requests.md`: FR-012 and FR-013 marked Implemented.

### Deployment
- Apply the migration, then deploy `admin-resend-verification` with `verify_jwt = false`.

## [0.8.0] — 2026-10-27 — 6-digit sign-in code (FR-014)

### Added
- Sign-in and confirm-signup emails show a 6-digit code next to the button. After **Email me a sign-in code**, the sign-in
  screen shows a code box, so players can sign in inside WhatsApp or any in-app browser without switching browsers.
- The code screen is remembered for an hour, so switching to the mail app and back (or a reload) keeps it.
- FAQ: updated sign-in answers and a new entry for "Every time I open a game link from WhatsApp, it asks for my email again".

### Deployment
- Paste the updated `supabase/templates/magic_link.html` and `confirm_signup.html` into Supabase Auth → Email Templates,
  and check Auth → Providers → Email → Email OTP length is 6.

## [0.7.2] — 2026-10-23 — Branded sign-up email, links to PickleMe, simpler game-link join

### Changed
- New `supabase/templates/confirm_signup.html` (Confirm signup) and refreshed `magic_link.html`, both in the same style
  as the waitlist-promotion email. Both link to jon.doblados.net/pickleme; the app verifies the token with Supabase.
  (Previously Confirm signup still used Supabase's default text and linked to supabase.co.)
- Confirmation page says "Welcome. / Confirm your email" for new users (`flow=signup`).
- Removed the **All games** button from the join screen for people opening a game link before joining the group.

## [0.7.1] — 2026-10-23 — Fix: stale sign-in after an account is deleted

### Fixed
- If an account is deleted (e.g. in the Supabase dashboard) while a browser is still signed in, the app showed the
  Welcome screen and failed with `profiles_user_id_fkey` on Continue. The app now checks the session with the server on
  load, signs out, and shows "Your previous sign-in was for an account that no longer exists…" on the sign-in screen
  (any game link in the URL is kept).
- Migration `20261023000010_deleted_account_session.sql`: `require_uid` reports `account_not_found` for sessions whose
  account no longer exists; `get_me` now requires a valid account. Tests `supabase/tests/deleted_account_session.sql` (7 checks).

### Changed
- `acceptance.sql` finds the seeded group by creation order instead of by name (the group was renamed).

## [0.7.0] — 2026-10-23 — Admins can rename the group (FR-011)

### Added
- **Group name** card at the top of Members & invites (admins only): edit, Save name / Cancel; top bar updates immediately.
- Migration `20261023000009_rename_group.sql`: `rename_group` (admin only, 1–80 characters, extra spaces tidied,
  `group_renamed` log entry with old and new names; no-op if unchanged). Tests `supabase/tests/rename_group.sql` (14 checks).
- FAQ: "Can I change the group name?"

## [0.6.0] — 2026-10-23 — Admins can delete cancelled games (FR-010)

### Added
- **Delete game** under Admin tools on a cancelled game (admins only; organisers and players don't see it).
  Two-tap confirmation; returns to the games list afterwards.
- Migration `20261023000008_delete_cancelled_game.sql`: `delete_game` (admin + cancelled only). Removes the game, its
  sign-ups, attendance, emails queue and game log entries; a group-level `game_deleted` entry records title, date and who deleted it.
- Tests `supabase/tests/delete_cancelled_game.sql` (12 checks). FAQ: "Can I delete a game?"

### Data
- 2026-10-23: deleted the cancelled game "Tuesday Socials" (3 Nov 2026, 0 sign-ups) directly on request.

## [0.5.0] — 2026-10-23 — Re-copy invite links and see who joined (FR-009)

### Added
- Members & invites: **Copy link** and **Copy WhatsApp message** for every active invite link, any time.
- Each link shows its creator, uses and expiry, and an expandable **Joined with this link** list (name, date and time).
- **Joined from a game link** list for people who joined the group from a shared game (game name and date).
- Migration `20261023000007_invite_copy_history.sql`: private `invite_tokens` table (no client access),
  `get_invite_link`, `list_invites_detail`, `list_game_link_joins`. Tests `supabase/tests/invite_copy_history.sql` (23 checks).

### Notes
- Links created before this release were stored only as a hash and cannot be copied again; they show a note
  and keep working. Join history for them comes from the existing audit trail and matches their use counts.
- Turned-off, expired and used-up links cannot be copied.

## [0.4.0] — 2026-10-23 — Late sign-ups (FR-008)

### Added
- Players can join a game after it starts, until it ends, while a playing place is free (every game). After the start
  there is no waitlist: a full in-progress game rejects new sign-ups. Works from the WhatsApp game link too.
- Late joiners, and waitlisted players promoted after the start, are added to attendance as Unmarked and handled like
  everyone else when the game ends. Late joins are audited as `joined_late`.
- Migration `20261023000006_late_signups.sql`; tests `supabase/tests/late_signups.sql` (27 checks, all pass).
- FAQ: "Can I join a game that has already started?"

### Changed
- Game page shows **Join now** and "Game in progress — N spots still free" during a game with free places.
- `game_access_attendance.sql` check M2 now only covers games that started before the v0.3.0 release.

## [0.3.1] — 2026-10-23 — Inline attendance in the Playing list

### Changed
- Organisers and admins mark attendance directly in the Playing list once a game starts: Present, Excused and No-show
  buttons next to each name (tap again to clear). A live summary and legend sit under the Playing heading.
- Players who were on the list at the start but withdrew or were removed later appear below the list so they can still be marked.
- The bottom panel is now Attendance reports only (export this game, group report, repeat no-shows); the per-player dropdowns are gone.
- Remove buttons are hidden in the Playing list after the game starts (the waitlist still has them until the game ends).

## [0.3.0] — 2026-10-23 — Join from game link (FR-006), attendance and no-show reports (FR-007)

### Added
- Opening a shared game link while not in the group now shows the game, then **Join group & game**: sign in with email,
  choose a display name, and join the group and the game (or waitlist) in one step. Works for forwarded links too.
- Attendance & reports panel on the game page (organisers and admins only): Present / No-show / Excused / Unmarked,
  per-game CSV export, date-range group attendance report, repeat no-show list (threshold default 2) with CSV export.
- Migration `20261023000005_game_access_attendance.sql`: `preview_shared_game`, `join_shared_game`,
  `attendance_sessions`, `game_attendance`, `get_game_attendance`, `mark_game_attendance`, `attendance_report`, and
  triggers that freeze the playing list at start time before any later roster change.
- `supabase/tests/game_access_attendance.sql`: 52 database acceptance checks (all pass); existing `acceptance.sql`
  (25 checks) still passes with the migration applied.
- Privacy Policy (updated 23 Oct 2026) and FAQ cover joining from game links, attendance records, exports and retention.

### Changed
- Reports capture any started game in range that no one had opened yet, so those games appear as Unmarked instead of
  being left out. Date ranges are limited to one year.
- Attendance polling no longer locks the game row once the playing list has been captured.

### Follow-ups
- [ ] The 12-month deletion/anonymisation job (from 0.2.1) must also cover attendance records and audit details.
- [ ] Two-device race for the last place was not run as a live concurrent test; joins lock the game row the same way
  as the existing join, which was already tested.

## [0.2.1] — 2026-10-20 — Privacy notice, Privacy Policy and FAQ

### Added
- Short privacy notice under the "Email me a sign-in link" button on the sign-in screen, linking to the Privacy Policy
  (PDPA notification at the point of collection).
- Privacy Policy page (`?view=privacy`), tailored to how PickleMe actually works: Supabase, Resend, GitHub Pages and
  Google Fonts as providers; emails not visible to anyone in the app; no analytics or ad trackers; contact jon@doblados.net.
- FAQ & guide page (`?view=faq`) that doubles as a user guide: signing in, joining, waitlist, withdrawing, sharing,
  organiser tasks and privacy.
- Footer with "FAQ & guide" and "Privacy Policy" links on every screen (sign-in, onboarding and the signed-in app).
  Both pages are public, and opening them keeps any invite or game link parameters so nothing is lost on the way back.

### Follow-ups
- [ ] The policy commits to deleting or anonymising identifiable sign-up records 12 months after a game; a scheduled
  clean-up job still needs to be built.
- [ ] Account deletion is by email request for now; self-service deletion not yet built.

## [0.2.0] — 2026-10-19 — Promotion emails (FR-004, Phase 7)

### Added
- Added FR-004 Promotion emails and FR-005 Sign-in CAPTCHA to `feature-requests.md`; FR-004 now Implemented.
- Migration `20261019000004_promotion_emails.sql`:
  - `notification_outbox` gains `status` (pending/sending/sent/skipped/failed), `claimed_at`, `next_attempt_at`,
    `provider_message_id`, `skipped_reason`.
  - Enabled `pg_net` and `pg_cron`. A statement trigger on the outbox calls the Edge Function right after a promotion
    commits; a cron job every 2 minutes retries anything due.
  - Shared secret and function URL stored in Supabase Vault; database ↔ function calls are authenticated with it.
  - `claim_promotion_emails` (row locking with SKIP LOCKED, max 50 per run), `complete_promotion_email` (sent, or retry with
    2/4/8/16-minute backoff, failed after 5 attempts), `release_promotion_emails` (return rows without using an attempt).
  - Eligibility re-checked at send time: skipped if the player withdrew, is no longer in the playing list, the game was
    cancelled, or the game has finished.
- Edge Function `send-promotions` (Deno): sends one email per promotion through the Resend API from
  `PickleMe <games@pickleme.doblados.net>`, with an idempotency key per promotion so retries never send twice.
  Email includes name, game, date, time, location, playing-list position, "View the game" link and a reminder to withdraw
  if they can't make it. If `RESEND_API_KEY` is missing it releases rows and returns 503 (nothing is lost).
- Waitlist message in the app now says "…and we'll email you."
- `supabase/tests/promotion_emails.sql`: 12 checks, all passing (claim, sent, no duplicates, skip after withdrawal,
  backoff, re-claim, release, cancelled game, wrong secret, players can't read the outbox, trigger fires).
- Verified live: function rejects missing/wrong secret (401/403); database → function call works and reports
  "RESEND_API_KEY not configured" until the secret is added.
- Confirmed Resend DNS records for `pickleme.doblados.net` and DMARC for doblados.net are published.

### Verified live (2026-10-19)
- Jon added `RESEND_API_KEY`. End-to-end test with Resend test inboxes (game with 1 spot; player 1 withdrew):
  the waitlisted player's email was sent through Resend about 2 seconds after the withdrawal (status `sent`, 1 attempt,
  Resend message ID recorded). Test accounts and game deleted afterwards; real games and members untouched.

## Unreleased (folded into 0.2.0)

- Added `feature-requests.md` to track requested features (FR-001 Create group, FR-002 Group switcher,
  FR-003 Group-aware invites and game links).

## [0.1.2] — 2026-10-19 — Email delivery plan

- Checked doblados.net DNS: hosted at Moniker; root MX/SPF belong to Google Workspace; `mail.doblados.net` is a Google CNAME;
  no DMARC record yet.
- Chose a dedicated sending subdomain `pickleme.doblados.net` (Resend region Tokyo) so Workspace email is unaffected.
- Added `docs/resend-setup.md` with the Resend, Moniker DNS and Supabase SMTP steps.

## [0.1.1] — 2026-10-19 — Sign-in troubleshooting

### Found
- First sign-in links redirected to `http://localhost:3000` because the Supabase Auth Site URL / Redirect URLs were still at defaults.
- Further requests then failed with `429 over_email_send_rate_limit`: Supabase's built-in sender allows only 2 emails per hour
  per project (both were used at 16:03 and 16:06 UTC on 18 Oct). The built-in sender also only delivers to Supabase team-member
  addresses, so `jon@doblados.net` may not receive mail until custom SMTP (Resend) is configured.

### Changed
- Sign-in error messages now distinguish the hourly email limit ("try again in about an hour"), the 60-second per-address
  cooldown, and general request throttling (previously all showed "wait a minute").
- Made `jon.doblados@gmail.com` (Jon's existing account, created during the first sign-in) an admin of Tuesday Socials @CBP1,
  and added it to `private.bootstrap_admins`. `jon@doblados.net` remains a bootstrap admin too.

## [0.1.0] — 2026-10-19 — Pilot-ready core (Phases 1–6)

### Decisions (confirmed with Jon)
- Hosting: new public repo `jondoblados/pickleme`, published as a GitHub Pages project site at `https://jon.doblados.net/pickleme/`
  (same pattern as the existing `poc` repo; the main `jondoblados.github.io` site is untouched).
- Backend: Supabase project `pickleme` (ref `bzxkbulljurizjrpixdm`), region `ap-southeast-1` (Singapore), org "Dobi", $0/month plan.
- Email provider: Resend (custom SMTP) — setup pending, see "Open items".
- First group: **Tuesday Socials @CBP1**, default capacity 16, timezone Asia/Singapore.
- Organisers: Jon, Mario, Shawn, CK, WS. `jon@doblados.net` becomes admin automatically on first sign-in; Jon then promotes
  the others to Organiser from the Members page after they join.

### Phase 1 — Foundation
- Investigated existing GitHub Pages setup: `jondoblados.github.io` (legacy build, CNAME `jon.doblados.net`) and `poc`
  (Actions-based project site at `/poc/`). Confirmed `/pickleme/` was free (404) with no conflicting folder.
- Scaffolded React 19 + TypeScript + Vite 8 app with `base: '/pickleme/'`.
- Added `.github/workflows/deploy.yml` (build → upload-pages-artifact → deploy-pages), with actions pinned to commit SHAs
  matching the `poc` repo convention.
- Versioned all database changes in `supabase/migrations/`.

### Phase 2 — Authentication
- Passwordless email magic links via `signInWithOtp`, implicit flow so links work when the email opens in a different browser
  from the WhatsApp in-app browser.
- Destination (game / invite) is carried inside the link's redirect URL and validated against an allow-list (no open redirects).
- Optional custom template (`supabase/templates/magic_link.html`) uses a token hash plus a "Continue" button page, so email
  link scanners cannot consume the one-time link.
- Clear handling for expired/used links, 60-second resend cooldown, sign-out, first-run display-name onboarding.
- Invite links: organisers create a link (30 days, up to 200 uses); only a SHA-256 hash of the token is stored; links can be turned off.

### Phase 3 — Signup engine (database)
- Tables: `profiles`, `groups`, `group_members`, `group_invites`, `games`, `registrations`, `audit_events`,
  `notification_outbox`, plus server-only `private.bootstrap_admins`.
- RLS on every table; clients have SELECT only, all writes go through `security definer` functions with a fixed `search_path`
  and explicit role checks. Anonymous users have no access.
- Queue: immutable database-assigned `queue_no` per game; positions 1–capacity = playing, the rest = waitlist.
  Every signup-changing function locks the game row (`SELECT … FOR UPDATE`).
- Functions: `join_game`, `withdraw_game`, `remove_registration`, `create_game`, `update_game`, `set_game_status`,
  `get_game`, `list_games`, `get_me`, `set_display_name`, `create_invite`, `revoke_invite`, `redeem_invite`,
  `list_members`, `set_member_role`.
- Rules: one active registration per player per game; rejoin goes to the end; closing registration blocks joins but allows
  withdrawals; joins blocked after start; capacity can't drop below confirmed players; cancelling is permanent.
- Promotions (from withdrawals, removals or capacity increases) are written to `notification_outbox` (deduplicated) ready for Phase 7.
- Realtime enabled for `registrations` and `games`.

### Phase 4 — Player interface
- Mobile-first UI: games list with fill meter and personal status chip; game page with "You're playing — #n" / "Waitlist — #n",
  numbered Playing and Waitlist lists, Join / Join waitlist, two-tap Withdraw.
- Live updates via Supabase Realtime, plus refetch on tab focus, reconnect and after every action (the server is always the
  source of truth).
- Share: Copy game link, Copy WhatsApp message, Open in WhatsApp.

### Phase 5 — Organiser interface
- Create game (pre-filled from the last game + 7 days, else next Tuesday 7–9 pm @ CBP1, 16 players), edit game, close/reopen
  registration, cancel game, remove a player (two-tap confirm).
- Members & invites page: create/copy/share/turn off invite links; admin can set member roles (Player / Organiser / Admin).

### Phase 6 — Testing & hardening
- `supabase/tests/acceptance.sql`: 25 database checks, all passing — 16 playing + waitlist #1/#2, double-tap join, withdraw
  promotes next, waitlist closes up, rejoin at end, non-member blocked (RPC and RLS), player can't remove others or
  self-promote, direct table writes denied, no emails in roster, capacity rules, organiser removal, closed registration, bad invite.
- Browser QA (Playwright, 375 px and 1280 px) against the live database with temporary accounts: onboarding, create game,
  join, waitlist, live update across sessions, withdrawal promotion, invite redemption, non-member screen, expired-link handling.
- Concurrency check: simultaneous joins for the last place — exactly one player got it, the other became waitlist #1, no duplicates.
- Security advisor: only expected notices (intentional authenticated RPCs; outbox has no client policy by design).
- All QA accounts and test data removed afterwards.

### Open items
- [ ] Jon: set Supabase Auth Site URL and Redirect URLs (see README).
- [ ] Jon: create Resend account, verify a sending domain (DNS records for doblados.net), and enter SMTP settings in Supabase.
- [ ] Jon: paste the custom Magic Link / Confirm signup template (recommended).
- [ ] Jon: sign in first as `jon@doblados.net`, create the invite link, share it, then promote Mario, Shawn, CK and WS to Organiser.
- [ ] Phase 7: promotion-email worker (Edge Function reading `notification_outbox`, sending via Resend, retries) — after Resend is set up.
- [ ] Consider CAPTCHA on sign-in before wider rollout.
