import type { ReactNode } from 'react'

export const PRIVACY_CONTACT = 'jon@doblados.net'
export const POLICY_UPDATED = '11 December 2026'

type Nav = (view: 'privacy' | 'faq') => void

/** Footer shown on every screen. Links keep any invite/game parameters so nothing is lost. */
export function Footer({ onNav, dark = false }: { onNav: Nav; dark?: boolean }) {
  const link = (view: 'privacy' | 'faq', label: string) => (
    <a href={`?view=${view}`} onClick={e => { e.preventDefault(); onNav(view) }}>{label}</a>
  )
  return (
    <footer className={`footer${dark ? ' footer-dark' : ''}`}>
      <nav aria-label="Help and legal">
        {link('faq', 'FAQ & guide')}
        <span aria-hidden="true">·</span>
        {link('privacy', 'Privacy Policy')}
      </nav>
      <p>PickleMe · pickleball game sign-ups</p>
    </footer>
  )
}

function Mail() {
  return <a href={`mailto:${PRIVACY_CONTACT}`}>{PRIVACY_CONTACT}</a>
}

export function PrivacyPolicy({ onNav }: { onNav: Nav }) {
  return (
    <article className="doc">
      <h1 className="display">Privacy Policy</h1>
      <p className="muted small">Last updated: {POLICY_UPDATED}</p>
      <p className="lede">The short version: we use your email to sign you in and your display name to show you on game lists.
        Other players never see your email. If you start signing in but don't confirm, your group's admins may see a partly hidden
        version of it so they can resend the email. We don't sell your information or use it for advertising.</p>

      <h2>1. Who we are</h2>
      <p>PickleMe is a web app run by Jon Doblados to help pickleball groups organise games, manage sign-ups and keep waitlists.
        For privacy questions or requests, email <Mail />.</p>

      <h2>2. Information we collect</h2>
      <ul>
        <li><b>Email address</b> — to create your account and send you passwordless sign-in emails (a 6-digit code and a sign-in link).</li>
        <li><b>Where you started signing in</b> — if you request a sign-in email from a game or group invite link and are new to PickleMe,
          we record which game or invite it came from (an invite is recorded as a one-way code, not the link itself). This lets that group's admins
          see that you are waiting to confirm and resend the email.</li>
        <li><b>Display name</b> — the name other members of your group see on game lists.</li>
        <li><b>Profile photo (optional)</b> — if you add one. Your browser crops and resizes it to a small square and saves a new copy before
          uploading, which removes hidden photo details such as location and camera information. If you don't add one, others see your initials.</li>
        <li><b>Group membership and role</b> — for example player, organiser or admin.</li>
        <li><b>Game sign-up records</b> — games you join, your playing or waitlist position, withdrawals, removals by an organiser, and when these happened.</li>
        <li><b>Attendance records</b> — whether an organiser marked you Present, No-show or Excused for a game you were on the playing list for, who marked it and when.</li>
        <li><b>Group activity log</b> — a record of actions in a group, such as joining the group or a game, withdrawing, removals, game changes,
          role changes, invite links and confirmation emails resent by an admin, with who did it, who it affected, the names shown at the time, and when. Automatic actions, such as waitlist promotions, record whose
          action triggered them.</li>
        <li><b>Mobile numbers for paid games</b> — on the day of a game with a court booking fee, players on the playing list enter a mobile
          number (any country code) to confirm their place. It's stored for that game only, isn't added to your profile, and isn't written to the activity log.
          Organisers who collect court fees also enter a Singapore PayNow mobile number for the game.</li>
        <li><b>Technical information</b> needed to run and secure the service, such as sign-in records, session information, error logs and security logs.</li>
      </ul>
      <p>PickleMe does not use passwords. Your email and account details are still personal information, and we treat them that way.</p>

      <h2>3. How we use it</h2>
      <ul>
        <li>Send sign-in codes and links, and keep you signed in.</li>
        <li>Let group admins see who is still waiting to confirm their email and send them a fresh confirmation email.</li>
        <li>Manage group membership and what each role can do.</li>
        <li>Process sign-ups, withdrawals and waitlist positions.</li>
        <li>Show game lists to members of your group.</li>
        <li>Show your profile photo, if you add one, next to your name so members of your groups can recognise you.</li>
        <li>Email you when you move from the waitlist into the playing list.</li>
        <li>Let organisers record attendance and review attendance and repeat no-show reports for their group, so places go to people who turn up.</li>
        <li>Let organisers see who has confirmed their place in a paid game, and show players where to pay their share of the court fee.</li>
        <li>Keep a group activity log so admins can see who changed what and resolve disputes.</li>
        <li>Investigate problems, prevent misuse and keep the service secure.</li>
        <li>Answer questions and privacy requests, and meet legal requirements.</li>
      </ul>
      <p>We don't use your email for marketing.</p>

      <h2>4. What other users can see</h2>
      <p>Members of your group can see your display name, your role, and your status in that group's games (playing or waitlist, and your position).
        Organisers can also remove a player from a game.</p>
      <p>If you add a profile photo, only people who share a group with you can see it — on member lists, game lists, invite lists and, for admins,
        the activity log. It is stored privately and shown through short-lived links that expire after an hour; it is never public.
        People outside your groups, and anyone who isn't signed in, can't see it in the app. It does appear in roster images, described below.</p>
      <p>Attendance records are visible only to that group's organisers and admins, not to other players. Organisers and admins can
        export attendance and repeat no-show reports for their group as spreadsheet (CSV) files; once exported, those files are their responsibility.</p>
      <p>Anyone who receives a game link (including a forwarded one) can sign in with a verified email and join that game's group in one step.
        Once they join, they become a group member and can see the group's game lists like any other member.</p>
      <p>Organisers and admins can make a roster image (a picture of the Playing and Waitlist lists with display names) to share in WhatsApp.
        It shows each player's profile photo if they've added one, otherwise their initials. It doesn't include emails or attendance.
        Once shared, the image — including any photos in it — can be seen by everyone in that chat, can be forwarded, and won't update.
        If you don't want your photo in shared roster images, remove it from the tab with your name.</p>
      <p>For games with a court booking fee, the total and the estimated share per player are shown to group members wherever the game appears,
        including WhatsApp messages and roster images. The PayNow name and number are shown only to organisers, admins and players who owe a share.
        A mobile number you enter to confirm your slot is visible only to that group's organisers and admins, never to other players, and never
        appears in shared messages or images. PickleMe doesn't take payments; you pay in your own banking app.</p>
      <p>The group activity log is visible to that group's admins, who can export it as a spreadsheet (CSV) file; once exported, that file is their responsibility.
        The PickleMe operator (platform admin) can also read any one group's log in the app, read-only and without exporting it, for support and oversight.
        Each such visit is recorded in that group's log as <b>Platform admin viewed log</b>, so the group's admins can see it.
        The operator also sees a list of all groups with each group's name, number of members, admins' display names, number of
        upcoming games and when it was last active, but not members' emails.</p>
      <p>Your full email address is not shown to other players, organisers or admins anywhere in the app. Only the operator can see it,
        through the back-end systems used to run PickleMe, and only to operate and support the service.</p>
      <p>One exception, for admins only: if you asked for a sign-in email from one of a group's game or invite links but haven't confirmed it yet,
        that group's admins see a partly hidden address (for example <b>ec•••@yahoo.com.sg</b>: the first one or two characters and the domain),
        when you started, and which link you used. They can ask PickleMe to send you a fresh confirmation email; the full address stays on our servers.
        Admins of other groups never see it. Once you confirm, you drop off that list. Admins can also see whether a member's email is confirmed.</p>
      <p>People outside your group can't see its games or player lists. If someone copies a list into WhatsApp or elsewhere,
        that copy is outside PickleMe — please respect other players' privacy when sharing.</p>

      <h2>5. Service providers</h2>
      <ul>
        <li><b>Supabase</b> — sign-in, database, file storage for profile photos, and back-end services (hosted in Singapore).</li>
        <li><b>Resend</b> — delivers sign-in, confirmation and waitlist emails.</li>
        <li><b>GitHub Pages</b> — hosts the web app.</li>
        <li><b>Open-Meteo</b> — weather forecasts for game venues in groups that use it. PickleMe's server sends it only the venue's map coordinates;
          no names, emails or game details.</li>
        <li><b>NEA / Meteorological Service Singapore, via data.gov.sg</b> — official Singapore forecasts for groups whose admin has chosen them.
          PickleMe's server downloads the national forecast feeds and picks out the venue's area itself, so it sends no venue, names, emails or game details.</li>
        <li><b>OneMap</b> (Singapore Land Authority) — address search when an organiser sets up a venue's weather. It receives only the
          text the organiser types.</li>
        <li><b>Google Fonts</b> — supplies the fonts the app displays, so your browser connects to Google when you open PickleMe.</li>
      </ul>
      <p>These providers only process what they need to deliver their service, such as your email address, sign-in data or technical request details
        (for example your IP address). We may also disclose information where the law requires or allows it.
        We do not sell your personal information or share it with advertisers.</p>

      <h2>6. Processing outside Singapore</h2>
      <p>Some providers may process or store information outside Singapore. Where Singapore's Personal Data Protection Act (PDPA) applies to
        such a transfer, we take appropriate steps so that your information gets protection comparable to the PDPA.</p>

      <h2>7. Browser storage</h2>
      <p>PickleMe stores your signed-in session in your browser and remembers the last email you used to sign in on that device.
        After sending a sign-in email it also remembers, for up to an hour, which address it was sent to, so the code box is still there when you come back.
        For organisers who collect court fees, it remembers your own PayNow number on that device to pre-fill the next game, and it remembers
        which fee-change notices you've dismissed.
        We don't use analytics, advertising trackers or advertising cookies.</p>
      <p>Signing out ends your session on that device. <b>Sign out on all devices</b> (in the tab with your name) ends your sessions on every device.
        Clearing your browser data also removes the session, but doesn't delete your PickleMe account.</p>

      <h2>8. How long we keep information</h2>
      <ul>
        <li><b>Account, profile and membership:</b> while you have an account. Deleted when you ask us to close it.</li>
        <li><b>Game sign-up history:</b> the app shows past games for 60 days. We keep identifiable sign-up records for up to 12 months after a game, then delete or anonymise them.</li>
        <li><b>Attendance records:</b> kept for up to 12 months after a game, then deleted or anonymised together with sign-up records.</li>
        <li><b>Slot confirmation numbers:</b> deleted automatically 30 days after the game, or straight away if you withdraw or the organiser removes the fee.
          PayNow numbers for a game are deleted if the fee is removed, otherwise with the game.</li>
        <li><b>Profile photo:</b> until you change or remove it, or close your account. A replaced or removed photo is deleted straight away;
          if that fails, or you close your account, a weekly clean-up deletes it within 7 days. No one else can see it in the meantime.</li>
        <li><b>Unconfirmed sign-ups:</b> shown to the group's admins for up to 30 days. If you never confirm, the operator may delete the unconfirmed account.</li>
        <li><b>Group activity log:</b> kept while the group exists, including after a game is deleted, so admins can review past changes.
          It keeps the names shown at the time. If you close your account, ask us and we'll remove or anonymise your name in it.</li>
        <li><b>Security, audit and email-delivery records:</b> only as long as needed for security, troubleshooting and legal needs, in line with our providers' log retention.</li>
        <li><b>Backups:</b> deleted information may remain in restricted backups until those backups expire.</li>
      </ul>

      <h2>9. Your choices and requests</h2>
      <p>Email <Mail /> to:</p>
      <ul>
        <li>Ask what personal information we hold about you and how it has been used or disclosed.</li>
        <li>Correct inaccurate information (you can change your display name and profile photo yourself under your profile).</li>
        <li>Withdraw consent for us to use your information.</li>
        <li>Close your account and delete your information.</li>
        <li>Raise a privacy concern or complaint.</li>
      </ul>
      <p>We may need to confirm your identity first. If you withdraw consent or close your account, you won't be able to sign in or sign up for games;
        we'll explain any information we have to keep and why.</p>

      <h2>10. Security</h2>
      <p>We use access controls, row-level security and authentication checks to protect your information. No online service can guarantee absolute security.
        Don't share your sign-in codes or forward your sign-in emails, and sign out on shared devices. PickleMe will never ask you for your code by message or phone.</p>

      <h2>11. Changes to this policy</h2>
      <p>We'll publish any updates here with a new date. If we want to use your information for a new purpose, we'll tell you and ask for consent where required.</p>

      <p className="doc-foot muted small">Questions? See the <a href="?view=faq" onClick={e => { e.preventDefault(); onNav('faq') }}>FAQ</a> or email <Mail />.</p>
    </article>
  )
}

function Q({ q, children }: { q: string; children: ReactNode }) {
  return (
    <details className="faq-item">
      <summary>{q}</summary>
      <div className="faq-answer">{children}</div>
    </details>
  )
}

export function Faq({ onNav }: { onNav: Nav }) {
  return (
    <article className="doc">
      <h1 className="display">FAQ & guide</h1>
      <p className="lede">Everything you need to sign up for games, manage the waitlist and, if you're an organiser, run your group.</p>

      <h2>Getting started</h2>
      <Q q="How do I sign in?">
        <p>Enter your email and tap <b>Email me a sign-in code</b>. The email has a 6-digit code and a sign-in button — no password needed.
          Type the code into the PickleMe screen that asked for your email, or tap the button. The code and button work once and expire after an hour.</p>
      </Q>
      <Q q="I didn't get the sign-in email.">
        <p>Wait a minute, then check your spam or promotions folder. You can request a new code after 60 seconds.
          Work email addresses sometimes hold or block sign-in emails; try a personal address, or ask a group admin to resend it.
          If you see a message about the email limit, try again later or let an organiser know.</p>
      </Q>
      <Q q="The code or link says it has expired or was already used.">
        <p>Each code and link works only once, and only the newest email counts. Go back to PickleMe and tap <b>Send a new code</b>.</p>
      </Q>
      <Q q="Every time I open a game link from WhatsApp, it asks for my email again.">
        <p>WhatsApp, Yahoo Mail, Gmail and some other apps open links in their own built-in browser, and each one keeps its own sign-in.
          If you sign in by tapping the email button, you end up signed in to whichever browser the mail app used, not the one WhatsApp opens.</p>
        <p>Fix: the next time PickleMe asks for your email inside WhatsApp, enter it, then type the <b>6-digit code</b> from the email into that same screen.
          You'll stay signed in there. Alternatively, long-press the game link in WhatsApp, choose <b>Open in Safari</b> (or Chrome), and sign in there once.</p>
      </Q>
      <Q q="How do I join my group?">
        <p>The easiest way: open a game link shared in your WhatsApp group, sign in with your email, choose a display name, then tap
          <b>Join group &amp; game</b>. You're added to the group and to the game (or its waitlist, if it's full) in one step.
          An organiser's group invite link also works: sign in, choose your display name, and you're added to the group.
          If you're signed in but see no games, ask for a game or invite link.</p>
      </Q>
      <Q q="Can I add a profile photo?">
        <p>Yes, if you want to. Open the tab with your name and tap <b>Add photo</b>, choose a picture, drag and zoom to fit the circle, then tap
          <b>Save photo</b>. Tap <b>Change photo</b> or <b>Remove photo</b> any time. Without a photo, others see your initials on a coloured circle.</p>
        <p>Only people in your groups can see it in the app. It isn't public, but it does appear on roster images organisers share in WhatsApp.</p>
      </Q>
      <Q q="What name will other players see?">
        <p>The display name you choose the first time you sign in (up to 40 characters). Change it any time from the tab with your name.
          Your email is never shown to other players.</p>
      </Q>

      <h2>Signing up for games</h2>
      <Q q="How do I join a game?">
        <p>Tap a game on the <b>Games</b> tab (or open the game link from WhatsApp) and tap <b>Join game</b>.
          Your status shows as <b>You're playing — #n</b>.</p>
      </Q>
      <Q q="What happens when a game is full?">
        <p>The button changes to <b>Join waitlist</b> and you get a waitlist number. Places are first come, first served.</p>
      </Q>
      <Q q="How does the waitlist work?">
        <p>If someone withdraws, is removed, or the organiser adds more places, the next person on the waitlist moves into the playing list automatically.
          We email you when that happens, from games@pickleme.doblados.net.</p>
      </Q>
      <Q q="How do I drop out?">
        <p>Open the game and tap <b>Withdraw</b>, then tap again to confirm. Please withdraw as early as you can so the next person gets your place.
          You can withdraw until the game ends, even if registration is closed.</p>
      </Q>
      <Q q="If I withdraw and rejoin, do I keep my place?">
        <p>No. Rejoining puts you at the end of the list.</p>
      </Q>
      <Q q="Why can't I join?">
        <p>Either the organiser has closed registration, the game has already started, or it was cancelled. The game page shows which.</p>
      </Q>
      <Q q="Do the lists update by themselves?">
        <p>Yes. When you see <b>Live</b> at the bottom of a game, changes appear automatically. If it says reconnecting, the lists refresh when you return to the tab.</p>
      </Q>
      <Q q="Where are past games?">
        <p>Tap <b>Show past games</b> at the bottom of the Games tab to see games from the last 60 days.</p>
      </Q>
      <Q q="How does the weather forecast work?">
        <p>For venues an organiser has set up, the game page shows a forecast from the day before the game. Each group's admin chooses the source.</p>
        <p><b>Open-Meteo</b> (the default): an overview of the whole game day, then on the day itself an hourly view from one hour before the game
          until one hour after it ends. It updates every hour for the area around the venue.</p>
        <p><b>NEA / MSS official forecast</b>: the day before, Singapore's four-day outlook for the game date. On the game day, the 24-hour forecast
          for the venue's region, plus NEA's two-hour forecast for the venue's area from two hours before the start. The two-hour forecast
          is checked every 15 minutes. Where it doesn't cover the whole game, the card says so and shows the 24-hour forecast for the rest.</p>
        <p>Both are area forecasts, not live conditions at the court, so the weather on site can differ. The forecast is for information only —
          any cancellation will come from your organiser.</p>
        <p>Organisers and admins: open a game and tap <b>Set up weather</b>, search for the venue's address and choose the right one.
          Every game in your group with the same location then shows the forecast. If you change a game's location, set it up again for the new venue.
          With the NEA source, also confirm the venue's forecast area: PickleMe suggests the nearest one and you can change it with <b>Change area</b>.</p>
        <p>Admins: choose the source in <b>Weather forecast source</b> on the Members tab. You can switch back at any time.</p>
      </Q>
      <Q q="How do I share a game?">
        <p>On the game page use <b>Copy game link</b>, <b>Copy WhatsApp message</b> or <b>Open in WhatsApp</b>.
          Anyone with the link can sign in and join your group and the game, so share it only with your group.</p>
      </Q>

      <h2>For organisers</h2>
      <Q q="How do I create a game?">
        <p>On the Games tab tap <b>New game</b>. Details are pre-filled from the last game, one week later. Check the date, time, place and player limit,
          save, then share the link in WhatsApp.</p>
      </Q>
      <Q q="Can I enter games in advance but show them later?">
        <p>Yes. When creating a game, choose <b>When should players see this game?</b>: <b>Visible now</b> (the default), <b>1 week before</b> or
          <b>2 weeks before</b>. Until then, only organisers and admins can see it, marked <b>Hidden until …</b> in the games list, and shared links won't open it for players.
          This lets you enter a whole season at once. New games copy the visibility and fee of the last game. Once players have joined, a game can't be hidden again.</p>
      </Q>
      <Q q="How do court booking fees work?">
        <p>Courts are booked outside PickleMe. Add the <b>total fee</b> (in SGD) when creating or editing a game, or later, and choose who players pay by PayNow:
          you, or another Singapore mobile number such as the person who booked the courts. Everyone sees the total and the estimated share, based on how many are playing;
          waitlisted players don't pay unless they move up. Players who joined before a fee was added or changed see a notice on the game.</p>
        <p>After the game, the final share splits the total between everyone on the attendance list (including late joiners), except players marked <b>Excused</b>.
          Unexcused no-shows still pay. Shares are rounded up to the cent.</p>
      </Q>
      <Q q="What is slot confirmation?">
        <p>For games with a fee, players on the playing list confirm their place on game day, from midnight until the start time, by entering a mobile number
          (any country code, as on WhatsApp). Organisers and admins see who has confirmed, with their numbers, under <b>Slot confirmations</b> on the game page.
          Confirming doesn't mark attendance or payment; mark attendance as usual. Numbers are deleted 30 days after the game.</p>
      </Q>
      <Q q="Can I change a game after posting it?">
        <p>Yes — open the game and tap <b>Edit game</b>. You can raise the player limit (waitlisted players move in automatically), but not lower it below the number already playing.</p>
      </Q>
      <Q q="What's the difference between closing and cancelling?">
        <p><b>Close registration</b> stops new sign-ups but still lets players withdraw; you can reopen it. <b>Cancel</b> is permanent.</p>
      </Q>
      <Q q="How do I cancel a game?">
        <p>Open the game and tap <b>Cancel game…</b> under Organiser tools. Choose a reason (Rain / wet courts, Lightning risk, Venue unavailable,
          Not enough players, Organiser unavailable, or Other), adjust the note if you like, then tap <b>Cancel game</b>. A reason is required.
          Everyone in the group sees your note, with your name and role, on the game page, in the games list, in the WhatsApp message and in the roster image.
          You can fix a typo later with <b>Edit note</b>; for games cancelled before reasons were required, tap <b>Add a reason</b>.
          The reason and any edits are kept in the admin activity log.</p>
      </Q>
      <Q q="How do I remove a player?">
        <p>On the game page, tap <b>Remove</b> next to their name, then tap again to confirm. The next waitlisted player moves in and gets an email.</p>
      </Q>
      <Q q="Can I join a game that has already started?">
        <p>Yes, as long as a place is still free. Open the game (or the WhatsApp link) and tap <b>Join now</b>; sign-ups stay open until the game ends.
          Once a game has started there is no waitlist: if every place is taken, you can't join. Organisers can still close registration at any time.</p>
      </Q>
      <Q q="How do I take attendance?">
        <p>Open the game once it has started. In the <b>Playing</b> list, each name gets three buttons: ✓ <b>Present</b>, ⊖ <b>Excused</b> and ✕ <b>No-show</b>.
          Tap one to mark the player, or tap it again to clear it. Present and Excused work during the game; No-show unlocks once the game has ended.
          Anyone who was on the list at the start but withdrew later is shown underneath so you can still mark them.
          Late joiners are added to the list as Unmarked, so mark them the same way as everyone else.
          You can correct a mark later, and every change is logged. Waitlisted players are not included, and unmarked players are never counted as no-shows.</p>
      </Q>
      <Q q="How do I see attendance reports and repeat no-shows?">
        <p>In <b>Attendance reports</b> at the bottom of the game page, choose a date range (up to one year) and tap <b>Generate report</b>. You'll see each player's present, no-show, excused and unmarked counts,
          and a <b>Repeat no-shows</b> list of anyone at or above the threshold you set (2 by default). Each list can be exported as a CSV file.
          Cancelled games are excluded. Games played before this feature was added have no attendance records.</p>
      </Q>
      <Q q="How do I invite players?">
        <p>Go to <b>Members & invites</b> and create an invite link. While a link is active you can copy it again at any time with
          <b>Copy link</b> or <b>Copy WhatsApp message</b>. Links last 30 days and can be used up to 200 times, and you can turn a link off at any time.
          Under each link, <b>Joined with this link</b> shows who joined with it and when; <b>Joined from a game link</b> lists people who joined from a shared game.
          Links created before 23 October 2026 can't be copied again; create a new one instead.</p>
      </Q>
      <Q q="How do I share the roster as an image?">
        <p>Organisers and admins: open the game and use <b>Share roster image</b>. Tap <b>Generate roster preview</b>, check it, then share it to
          WhatsApp or download the PNG and paste the caption. The image is a snapshot and doesn't update; the caption includes the game link for the latest list.
          It shows display names and, for players who've added one, their profile photo (others show initials), so share it with your group.
          Waitlisted players appear in their own section, and open places are shown as numbered circles.</p>
      </Q>
      <Q q="What is the Activity log?">
        <p>Group admins only (and the PickleMe operator, below). The <b>Activity log</b> tab lists what happened in your group: who joined the group or a game, withdrew or was removed, game edits,
          status and role changes, invite links and resent confirmation emails. Filter by date, game, person or action, open <b>View details</b> for
          before-and-after values, or download it as a CSV file. Names are shown as they were at the time. <b>(self)</b> means the person did it themselves, such as
          joining from a group link; <b>System</b> means it happened automatically, such as a waitlist promotion, with the person whose action
          triggered it. A few early group-link joins show the person's current name, marked <b>(current name)</b>.</p>
        <p>The PickleMe operator (platform admin) can read your group's log for support and oversight. They can't change anything
          from it or export it, and each visit appears in the log as <b>Platform admin viewed log</b> (at most once every 30 minutes).
          Their platform console lists every group with its member count, admins' names and upcoming games; it doesn't show emails.</p>
      </Q>
      <Q q="Someone says they can't confirm their email. What can I do?">
        <p>Admins: go to <b>Members & invites</b>. If they started signing in from one of your group's game or invite links, they appear under
          <b>Waiting for email confirmation</b> with a partly hidden address. Tap <b>Resend email</b> to send them a fresh code and link
          (once every 10 minutes), or <b>Dismiss</b> if you don't recognise them. Members whose email isn't confirmed show a <b>Not confirmed</b> badge.
          If they're stuck inside WhatsApp, point them to the 6-digit code tip above.</p>
      </Q>
      <Q q="Can I delete a game?">
        <p>Only group admins can, and only once a game has been cancelled. Open the cancelled game and tap <b>Delete game</b> under
          Admin tools, then tap again to confirm. This permanently removes the game and its sign-up history and can't be undone.</p>
      </Q>
      <Q q="Can I change the group name?">
        <p>Group admins can. Go to <b>Members & invites</b>, edit <b>Group name</b> and tap <b>Save name</b>. Everyone in the group sees the new name straight away.
          Invite links and game links keep working.</p>
      </Q>
      <Q q="Who can make someone an organiser?">
        <p>Admins can set a member's role to Player, Organiser or Admin on the Members page. Organisers can create, edit, close and cancel games and remove sign-ups.</p>
      </Q>

      <h2>Privacy and your account</h2>
      <Q q="Who can see my email address?">
        <p>No other player or organiser can see it in the app. It's used only to sign you in and send game emails.
          The one exception: if you started signing in from a group's link but haven't confirmed yet, that group's admins see a partly hidden
          version (like <b>ec•••@yahoo.com.sg</b>) so they can resend your confirmation email.</p>
      </Q>
      <Q q="Who can see the mobile number I enter for a paid game?">
        <p>Only that group's organisers and admins. It's used for that game only, isn't saved to your profile, never appears in WhatsApp messages,
          roster images or the activity log, and is deleted 30 days after the game (or straight away if you withdraw).</p>
      </Q>
      <Q q="Who can see my profile photo?">
        <p>In the app, only people who share a group with you, while signed in. It's stored privately and never public. It is also included in
          roster images that organisers and admins share in WhatsApp, where anyone in that chat can see it and the image can be forwarded.
          Location and camera details are removed before it's uploaded. Remove it any time from the tab with your name.</p>
      </Q>
      <Q q="How do I sign out or delete my account?">
        <p>Sign out from the tab with your name. <b>Sign out</b> ends your session on that device only, so you stay signed in on your other phones and computers.
          To end every session, for example after using a shared or lost device, choose <b>Sign out on all devices</b>.
          If you're signed out on another device, PickleMe takes you back to the sign-in screen the next time you use it there.</p>
        <p>To close your account and delete your information, email <Mail />.</p>
      </Q>
      <Q q="Where can I read the full privacy policy?">
        <p>See our <a href="?view=privacy" onClick={e => { e.preventDefault(); onNav('privacy') }}>Privacy Policy</a>.</p>
      </Q>
    </article>
  )
}
