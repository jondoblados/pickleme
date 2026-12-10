# PickleMe feature requests

Tracks requested features and their status. When a feature ships, its status changes to **Implemented** with the
version and date, and the details go in `changelog.md`.

**Process:** new feature ideas raised by Jon or in discussion are added here only after Jon confirms.

Status key: **Requested** · **In progress** · **Implemented** · **Declined**

## Summary

| ID | Feature | Status | Requested | Implemented |
|---|---|---|---|---|
| FR-001 | Create group | Implemented (form #20) | 2026-10-19 | — |
| FR-002 | Group switcher | Done (#18, #19, #23) | 2026-10-19 | — |
| FR-003 | Group-aware invites and game links | Implemented (#22) | 2026-10-19 | — |
| FR-004 | Promotion emails | Implemented (v0.2.0, live) | 2026-10-19 | 2026-10-19 |
| FR-005 | Sign-in CAPTCHA | Requested | 2026-10-19 | — |
| FR-006 | Join group and game from a shared game link | Implemented (v0.3.0) | 2026-10-23 | 2026-10-23 |
| FR-007 | Attendance tracking and no-show reports | Implemented (v0.3.0) | 2026-10-23 | 2026-10-23 |
| FR-008 | Late sign-ups while places are free | Implemented (v0.4.0) | 2026-10-23 | 2026-10-23 |
| FR-009 | Re-copy invite links; who joined with each link | Implemented (v0.5.0) | 2026-10-23 | 2026-10-23 |
| FR-010 | Admins can delete cancelled games | Implemented (v0.6.0) | 2026-10-23 | 2026-10-23 |
| FR-011 | Admins can rename the group | Implemented (v0.7.0) | 2026-10-23 | 2026-10-23 |
| FR-012 | WhatsApp roster image sharing | Implemented | 2026-10-24 | 2026-10-25 |
| FR-013 | Admin-only activity log | Implemented (platform admin access #21) | 2026-10-26 | 2026-10-26 |
| FR-014 | 6-digit sign-in code in the sign-in email | Implemented (v0.8.0, live) | 2026-10-27 | 2026-10-27 |
| FR-015 | Admins see unconfirmed sign-ups and resend confirmation | Implemented (v0.9.0, live) | 2026-10-27 | 2026-10-27 |
| FR-016 | Optional profile photos, visible to group members only | In progress (v0.10.0) | 2026-10-27 | — |
| FR-017 | Hourly weather forecasts for game venues | Implemented (v0.11.0, live) | 2026-11-05 | 2026-11-09 |
| FR-018 | Roster image with avatar circles | Implemented (v0.12.0) | 2026-11-09 | 2026-11-09 |
| FR-019 | Required cancellation reason, shown as a note from the organiser | Implemented (v0.13.0, live) | 2026-11-10 | 2026-11-10 |
| FR-021 | Scheduled game visibility, court booking fees and game-day slot confirmation | Implemented (v0.14.0, live) | 2026-11-13 | 2026-11-13 |
| FR-022 | Official NEA/MSS forecasts as a per-group weather source | Requested | 2026-12-01 | — |
| FR-023 | Platform admin role for overseeing all groups | Implemented (phases 1–7) | 2026-12-10 | — |

## Details

### FR-001 — Create group
- **Status:** Implemented (backend `create_group` live 2026-12-10; form merged in #20, brought forward from phase 7)
- **Requested:** 2026-10-19 by Jon
- **Description:** Admins can create a new group from the app by giving it a name, default player limit and timezone.
  The person who creates it becomes that group's admin.
- **Notes:** The database already supports multiple groups; this needs a secure `create_group` function and a form in the app.
  **Decided 2026-12-10:** only platform admins (FR-023) can create groups at launch, and they assign the group's first admin.
  **Also decided 2026-12-10:**
  - Group names must be unique, ignoring capitals and extra spaces.
  - With no admin email, the platform admin who creates the group becomes its admin.
  - When someone else is named, the platform admin is not added to the group; oversight stays with the platform role.
  - An email with no account yet becomes admin automatically at first sign-in, and may be pending for several groups.
  **Form (brought forward 2026-12-10):** platform admins get a **Create a group** card on their Profile page (and on the
  empty "You're signed in" screen). The form asks for the name, timezone (Asia/Singapore first), default player limit
  (1-200) and first admin (Me, or Someone else by email). Choosing Me opens the new group on Members & invites. For someone
  else, it confirms who the admin is (masked email if pending) and says no email is sent. The platform console stays in phase 7.

### FR-002 — Group switcher
- **Status:** Done (phase 3 #18, phase 4 #19)
- **Requested:** 2026-10-19 by Jon
- **Description:** A group picker in the header that remembers the last group you used. The games list, New game and
  Members & invites all follow the selected group. Players in several groups can also see a combined "My games" list
  with each game labelled by group.
- **Notes:** Until phase 3 the app always used the user's first group (`me.groups[0]`).
  **Phase 3 (selected group):** the app remembers the selected group per user on this device and falls back to the first
  group (by name) when nothing valid is saved. Opening a game from one of your groups selects that group. The Games list
  shows only the selected group's games.
  **Phase 4 (switcher):** members of several groups get a group picker in the header. Switching goes back to Games from
  game pages, keeps Members, and keeps the Activity log only for admins of the new group. The Games page offers
  **This group** / **All my groups**; "My games" lists every group's games with a group label, and New game shows only in
  the single-group view. **Decided 2026-12-10:** My games is the default for members of several groups; picking a group in
  the header shows that group's games. Members of one group see no change.
  **Remembered across visits (2026-12-10):** the This group / All my groups choice is saved per user on this device
  (`pickleme.gamesScope.<userId>`), like the selected group. Picking a group in the header saves This group. With nothing
  saved, the default above applies.

### FR-003 — Group-aware invites and game links
- **Status:** Implemented (#22, merged 2026-12-11; multiple groups, phase 6). App-only; no database change.
- **Implementation:** Redeeming an invite now selects that group and shows its games (This group), with a toast naming it.
  Opening a game link from another of your groups switches to it (from phase 3) and now says so once: "Now showing
  <group>, this game's group." Joining a game from a group you weren't in selects that group and the toast names it,
  with no extra switch notice. The WhatsApp game message and the roster caption now include a `Group:` line.
- **Requested:** 2026-10-19 by Jon
- **Description:** Invite links add players to the correct group (already true in the database), and opening a game link
  from another group switches the app to that group automatically.
- **Notes:** Depends on FR-002.

### FR-004 — Promotion emails
- **Status:** Implemented in v0.2.0 (2026-10-19). Live since `RESEND_API_KEY` was added; verified end to end.
- **Requested:** 2026-10-19 by Jon (priority: high)
- **Description:** When a waitlisted player moves into the playing list (because someone withdrew, an organiser removed
  a player, or the player limit was raised), email them automatically with the game details and a link to the game.
- **Notes:** Phase 7 of the implementation plan. The database already records promotions in `notification_outbox`.
  Sent via Resend from `pickleme.doblados.net`; deduplicated, retried with backoff, and skipped if the player is no longer
  playing or the game was cancelled by the time the email goes out.

### FR-005 — Sign-in CAPTCHA
- **Status:** Requested
- **Requested:** 2026-10-19 by Jon
- **Description:** Add a bot check (e.g. Cloudflare Turnstile or hCaptcha via Supabase Auth) to the sign-in form so
  automated requests can't use up the sign-in email allowance.
- **Notes:** Recommended before wider rollout beyond the first group.

### FR-006 — Join group and game from a shared game link
- **Status:** Implemented in v0.3.0 (2026-10-23).
- **Requested:** 2026-10-23 by Jon
- **Description:** A new user who opens a game link shared in WhatsApp can register with their email, choose a display
  name and, with one tap, join the game's group and the game (playing list or waitlist, depending on capacity).
- **Notes:** A game link now acts as an invitation to its group (forwarded links included). Requires a verified email.
  Membership and sign-up happen in one transaction, reusing the existing queue so capacity, order and duplicate
  protection are unchanged. Overlaps with FR-003 for the case of a game from a group the user isn't in yet.

### FR-007 — Attendance tracking and no-show reports
- **Status:** Implemented in v0.3.0 (2026-10-23).
- **Requested:** 2026-10-23 by Jon
- **Description:** Organisers and admins mark players Present, No-show or Excused, and generate attendance and repeat
  no-show reports with CSV export.
- **Notes:** Expected players are the playing list at start time. No-show only after the game ends. Changes are audited.
  Games that started before the release have no attendance records.

### FR-008 — Late sign-ups while places are free
- **Status:** Implemented in v0.4.0 (2026-10-23).
- **Requested:** 2026-10-23 by Jon
- **Description:** Allow sign-ups after a game starts (all games) while a playing place is free, until the game ends.
- **Notes:** No waitlist after the start. Late joiners start as Unmarked in attendance and are processed like
  everyone else at the end. Registration already stops at the end time (join and withdraw are blocked).

### FR-009 — Re-copy invite links; who joined with each link
- **Status:** Implemented in v0.5.0 (2026-10-23).
- **Requested:** 2026-10-23 by Jon
- **Description:** Admins and organisers can copy active invite links again, and see who joined with each link and
  who joined from a game link.
- **Notes:** Links created before v0.5.0 cannot be re-copied (hash only). Inactive links cannot be copied.

### FR-010 — Admins can delete cancelled games
- **Status:** Implemented in v0.6.0 (2026-10-23).
- **Requested:** 2026-10-23 by Jon
- **Description:** A Delete game button on cancelled games, for group admins only (not organisers).
- **Notes:** Permanent; removes sign-ups and history for that game. A group-level log entry records the deletion.

### FR-011 — Admins can rename the group
- **Status:** Implemented in v0.7.0 (2026-10-23).
- **Requested:** 2026-10-23 by Jon
- **Description:** Group admins can change the group name from Members & invites. Organisers and players cannot.
- **Notes:** 1–80 characters; renames are logged with the old and new names. Links are unaffected.

### FR-012 — WhatsApp roster image sharing
- **Status:** Implemented (PRs #1–#3, merged 2026-10-24 to 2026-10-25).
- **Requested:** 2026-10-24 by Jon
- **Description:** Generate a branded PNG showing the game details, Playing roster and ordered Waitlist, so WhatsApp
  group members can see who has signed up before opening the game link.
- **Layout:** Four columns by four rows for a 16-player game, with available places labelled; four columns by two rows
  for the first eight waitlist slots below. Number entries left-to-right, then top-to-bottom. Expand rows for other
  capacities or more than eight waitlisted players rather than omitting names.
- **Sharing:** Preview, share through the device share sheet where supported, and download PNG as a fallback. Keep the
  existing copyable WhatsApp message and clickable game link for the caption; test image/caption handling on mobile
  and WhatsApp Web before release.
- **Freshness:** Fetch the latest authorised roster before generation and include a snapshot timestamp with timezone.
  Clearly state that the shared image does not update and the game link has the latest list.
- **Privacy:** Initially organiser/admin-only generation. Include display names, signup positions and counts only;
  exclude email addresses, attendance/no-show information, personal YOU labels and admin controls. Warn that images
  can be forwarded. Prefer browser-side generation without publicly hosted roster images.
- **Prototype:** A sample PNG based on Jon's supplied screenshot was generated on 2026-10-24, with 10 players, six
  available places and an empty waitlist. It was labelled Test preview, not connected to live roster data or app code.

### FR-013 — Admin-only activity log
- **Status:** Implemented (PR #4, merged 2026-10-26). Platform admin access (multiple groups, phase 5) merged in #21; migration applied to production 2026-12-10.
- **Phase 5 (multiple groups, 2026-12-10):** group admins still see only the log of a group they administer, the selected
  group in the header. Platform admins also get the Activity log tab for the selected group, and the server lets them read
  any one group's log (migration `20261210000023_platform_log_access.sql`). Their view is read-only, with CSV export
  hidden, and a banner explains it. When a platform admin who isn't that group's admin opens it, the group's log gets a
  **Platform admin viewed log** entry (at most one per platform admin and group every 30 minutes, so filters and paging
  don't flood it). A platform admin who is that group's admin is treated as a group admin and isn't recorded. Switching
  groups resets the log view and keeps platform admins on the Activity log. The privacy policy and FAQ say the operator
  can read any group's log. Until the platform console (step 7), platform admins can only pick groups they belong to.
- **Fix (v0.9.1):** group-link joins now record the joiner's name (the invite is redeemed after the first name is saved; `set_display_name` fills earlier unnamed rows by user ID). The log labels self actions, member actions and system actions; waitlist promotions are system actions with `triggered_by`. Existing rows repaired by user ID with the current profile name, marked as such.
- **Requested:** 2026-10-26 by Jon
- **Description:** An admin-only Activity log screen showing player joins, withdrawals and organiser removals, plus
  game creation, edits, registration closing/reopening, cancellation and deletion. Reuse existing audit events.
- **Display:** Show event date/time in the group's timezone, the actor, action, affected player when applicable,
  game and recorded details. Clearly distinguish a player's withdrawal from an organiser removing that player.
- **Browsing:** Newest-first pagination, filters by date range, game, actor/affected player and action, with CSV export.
- **Access:** Group admins only, enforced by database policies and the query function as well as the UI. Remove the
  existing organiser read access to raw audit events; deny players, organisers and admins of other groups. Review
  dependent invite-history functions so their intended access is not accidentally broken or used to expose the log.
- **Edit history:** Record field-level previous/new values for future game edits, including title, date/time, location,
  capacity and notes. Do not invent historical values or positions that were not logged.
- **Deleted games:** Preserve future game audit history when a game is permanently deleted, with enough game context
  to understand retained entries. Existing cascade-deleted records cannot be recovered by this feature.
- **Integrity and retention:** Read-only in the app; no editing/deleting individual events. Preserve useful attribution
  when names change or accounts are deleted, while respecting the app's retention/anonymisation policy. Do not expose
  auth tokens, invite secrets or unnecessary personal data in log responses or exports.
- **Acceptance:** Test direct API/table access for all roles and cross-group isolation, filter/pagination/export
  correctness, before/after edit details, deleted-game history and clear handling of incomplete historical records.

### FR-014 — 6-digit sign-in code
- **Status:** Implemented (v0.8.0, live 2026-10-27).
- **Requested:** 2026-10-27 by Jon, after a player kept being asked for her email when opening game links from WhatsApp.
- **Problem:** WhatsApp and mail apps on iOS open links in their own in-app browsers, each with separate storage. Tapping the
  email link signs the player in to the mail app's browser, not the one WhatsApp opens.
- **Description:** Sign-in emails (Magic Link and Confirm signup templates) show a 6-digit code (`{{ .Token }}`) alongside the
  existing button. The sign-in screen offers a code box after sending, verifying with `verifyOtp({ email, token, type: 'email' })`
  in the same browser. The "code sent" state survives a reload or app switch for up to an hour.
- **Configuration:** Supabase Auth → Email OTP length must be 6 (the UI accepts 6–10 digits to be safe).

### FR-015 — Unconfirmed sign-ups for admins
- **Status:** Implemented (v0.9.0, live 2026-10-27).
- **Requested:** 2026-10-27 by Jon.
- **Design:** The sign-in screen sends `pm_pending_game` or `pm_pending_invite_hash` (SHA-256 of the invite token) as user metadata,
  stored by Supabase only for new accounts. `list_pending_signups` (admin-only) returns unconfirmed, non-dismissed accounts from the
  last 30 days attributed to that group, with `private.mask_email` (first 1–2 characters and the domain). The `admin-resend-verification`
  Edge Function calls `claim_verification_resend` as the admin (authorisation, 10-minute limit, audit `verification_resent`), looks up
  the address with the service role and calls `auth.resend({ type: 'signup' })`. `list_members` adds `email_confirmed` for admins only.
- **Privacy:** Privacy policy and FAQ updated to describe the masked address shown to admins.
- **Description:** Admins see people who requested sign-in from their group's game or invite link but haven't confirmed their
  email, with a partly hidden email address, and can send a fresh confirmation email. Members with an unconfirmed email get a
  **Not confirmed** badge. Admin-only, enforced in the database. The full email is never sent to the browser.

### FR-016 — Optional profile photos
- **Status:** In progress (v0.10.0, PR open).
- **Requested:** 2026-10-27 by Jon. Decision: visible to group members only.
- **Description:** Members can add, change or remove a profile photo. Others see it next to the name on member lists, rosters,
  invite join lists and the admin activity log; without one, initials on a colour derived from the user ID.
- **Privacy:** private bucket; owner-only writes into `<user_id>/`; reads only by people sharing a group (`private.can_view_avatar`);
  signed URLs (1 h); EXIF stripped by re-encoding in the browser; not in roster images; weekly orphan clean-up.
- **Acceptance:** non-members and signed-out visitors cannot read a photo; a user cannot write or delete in another user's folder;
  replaced photos are deleted; FAQ and privacy policy updated.


### FR-017 — Hourly weather forecasts for game venues
- **Status:** Implemented (v0.11.0, released 2026-11-07; hourly schedule on 2026-11-07; first live fetch 2026-11-09).
- **Requested:** 2026-11-05 by Jon. Decisions 2026-11-07: day-before overview covers the complete game date; game-day view runs
  from one hour before the start until one hour after the end; the venue is the address used for the game.
- **Description:** From 00:00 the day before a game, the game page shows the forecast for the whole game date. On the game day it
  shows hourly conditions from one hour before the start until one hour after the end. Data comes from Open-Meteo, refreshed
  every hour by a scheduled Edge Function (`weather-fetch`) while an eligible game exists. Organisers and admins map a game's
  location text once to a confirmed address and coordinates (OneMap search or manual entry); all of the group's games with that
  location share it.
- **Privacy:** Open-Meteo receives only venue coordinates; OneMap receives only the organiser's search text. Privacy policy and FAQ updated.
- **Details:** [feature-requests/FR-017-weather.md](feature-requests/FR-017-weather.md), [docs/fr017-weather.md](docs/fr017-weather.md).

### FR-018 — Roster image with avatar circles
- **Status:** Implemented (v0.12.0, released 2026-11-09).
- **Requested:** 2026-11-09 by Jon.
- **Description:** Replace the rectangle table in the roster image with avatar circles and names in a three-column
  list. Free playing places become empty circles numbered `#10`, `#11`, and so on; waitlisted players get a
  `WL1`, `WL2`, ... label.
- **Decisions (2026-11-09):** profile photo where set, otherwise initials (changes the FR-016 rule; privacy policy
  to be updated); Waitlist section only when someone is waitlisted, showing only the waitlisted players (no open
  placeholders); separate Playing and Waitlist sections; pickleball icon in the header; wordmark and text use the app's fonts and colours.
- **Details:** [feature-requests/FR-018-roster-avatars.md](feature-requests/FR-018-roster-avatars.md).

### FR-019 — Required cancellation reason, shown as a note from the organiser
- **Status:** Implemented (v0.13.0, released 2026-11-10, PR #11).
- **Requested:** 2026-11-10 by Jon (after cancelling the Tuesday game for rain).
- **Description:** Organisers and admins must give a reason to cancel a game. Players see it as an information note
  from the person who wrote it ("— Jon (Admin) · Tue 10 Nov, 4:12 pm") instead of only a red Cancelled pill.
- **Decisions (2026-11-10):** pulldown of five reasons (Rain / wet courts, Lightning risk, Venue unavailable, Not enough
  players, Organiser unavailable) plus Other; choosing one fills an editable note (3–200 characters). Shown on the game
  page, games list, WhatsApp message and roster image. Notes can be edited, or added to games cancelled before this release.
- **Details:** [feature-requests/FR-019-cancel-reasons.md](feature-requests/FR-019-cancel-reasons.md).

### FR-021 — Scheduled game visibility, court booking fees and game-day slot confirmation
- **Status:** Implemented (v0.14.0, live 2026-11-13).
- **Requested:** 2026-11-13 by Jon, for an organiser entering all of her Q1 2027 games in advance. Courts are booked
  outside PickleMe; FR-020 (court and facility prebooking, drafted on a separate branch) is not part of this.
- **Description:** When creating or editing a game, organisers choose when players can see it: **Visible now**
  (default), **1 week before** or **2 weeks before** the start. Hidden games are visible only to organisers and admins,
  including through links. Organisers can add a total court booking fee (SGD by default) at creation or later, paid by
  PayNow to the organiser (default) or another nominated mobile number. Wherever the game is published (games list, game
  page, shared preview, WhatsApp message, roster image, promotion emails) it shows the total and the per-player share
  based on current playing members. On the game day, players in paid games confirm their slot with a mobile number that
  only organisers and admins can see, stored for that game only.
- **Decisions (2026-11-13):** the final fee is shared by everyone on the playing list at the start time, including
  no-shows, except players marked Excused; players confirm from 00:00 on the game date until the start time; an in-app
  notice (no email) when a fee is added or changed; confirmation numbers take any country code (WhatsApp international
  format), are visible only to organisers and admins, and are deleted 30 days after the game; SGD only for now.
- **Details:** [feature-requests/FR-021-scheduled-games-fees.md](feature-requests/FR-021-scheduled-games-fees.md),
  [docs/fr021-plan.md](docs/fr021-plan.md), mockups in [docs/fr021-review/](docs/fr021-review/).

### FR-022 — Official NEA/MSS forecasts as a per-group weather source
- **Status:** Requested.
- **Requested:** 2026-12-01 by Jon, after a 2026-11-17 game where Open-Meteo forecast drizzle throughout but the
  venue was sunny. Builds on FR-017.
- **Description:** Add NEA/Meteorological Service Singapore forecasts from data.gov.sg (2-hour, 24-hour and 4-day) as
  a second weather source. Group admins choose Open-Meteo or NEA/MSS for their group; the game card shows only the
  selected source and never blends them. The NEA card shows the forecast area, validity period, issue time and the
  required attribution, with no hourly rain percentages or "Now" label.
- **Decisions (2026-12-01):** toggle is per group, admin-only, and audit-logged; default stays Open-Meteo; Open-Meteo
  is kept, not removed; the NEA area comes from the venue's postal code (OneMap → planning-area boundary → nearest
  label as fallback), with an organiser override; the API key is stored as the Supabase secret `DATA_GOV_SG_API_KEY`.
- **Open:** confirm the planning-area boundary source and its licence.
- **Details:** [feature-requests/FR-022-nea-weather.md](feature-requests/FR-022-nea-weather.md).

### FR-023 — Platform admin role for overseeing all groups
- **Status:** In progress (phase 1 live in production, 2026-12-10)
- **Requested:** 2026-12-10 by Jon
- **Description:** A platform-level role above group roles. Platform admins oversee all groups: they create groups and
  assign each group's first admin, and can view the activity log of the group currently selected. Group admins keep
  today's admin powers, scoped only to the group they administer.
- **Decisions (2026-12-10):**
  - The platform admin flag is stored outside group membership (`private.platform_admins`), so it can span groups.
  - `create_group` (FR-001) is platform-admin-only at launch.
  - Activity log (FR-013): group admins see it only for the selected group they administer. Platform admins can view the log
    of the group currently selected or loaded, one group at a time, read-only, and each view is recorded as
    `platform_log_viewed`.
  - The privacy policy and FAQ will say the platform operator can view any group's log for support and oversight.
- **Implementation order (multiple groups):**
  1. Platform admin role — **done** (migration `20261210000020_platform_admin_role.sql`).
  2. FR-001 backend: `create_group` — **done** (migration `20261210000021_create_group.sql`).
  3. FR-002 core: selected-group state replacing `me.groups[0]` — **done** (#18).
  4. FR-002 UI: header switcher and "My games" — **done** (#19).
  4a. FR-001 UI: Create group form — **done** (#20).
  5. FR-013 update: per-group log access for group and platform admins — **done** (#21; migration applied 2026-12-10).
  6. FR-003: group-aware game links — **done** (#22).
  7. Platform console — **done** (migration `20261211000024_platform_groups.sql`, applied to production 2026-12-11).
- **Platform console (phase 7, live 2026-12-11):** platform admins get **Open platform console** on their Profile (and on the
  empty signed-in screen), at `?view=platform`. It lists every group, members or not, sorted by name, with the admins'
  display names (or "First admin pending sign-up" / "No admin"), member and upcoming-game counts, created date and last
  activity (platform admin visits don't count), plus the platform admin's own role. Search appears with more than four
  groups. Each group opens its Activity log at `?view=platform&group=<id>`: read-only and recorded as
  **Platform admin viewed log** unless the platform admin is that group's admin (phase 5 rules, unchanged). Groups the
  platform admin belongs to also get **Switch to this group**. New `public.list_platform_groups()` returns only this
  metadata (no emails, rosters or log entries), refuses everyone without the platform role, and writes nothing to any log.
  The header group picker still lists only groups you belong to. Privacy policy and FAQ mention the group list.
- **Notes:** Before rollout beyond the first group: FR-005 (sign-in CAPTCHA), cross-group isolation tests in every phase,
  and the privacy policy and FAQ updates.
