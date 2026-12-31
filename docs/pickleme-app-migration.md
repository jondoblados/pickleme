# Moving PickleMe to pickleme.app

From `https://jon.doblados.net/pickleme/` to `https://pickleme.app/`. The Supabase project, database, accounts and data do
not change. This replaces the first draft of the plan (14-15 Dec 2026), which was written before the code was checked.

## What the code check changed
- PickleMe already has its own repo and Pages site, so no repo move is needed. There is no service worker to retire.
- One build now works at both addresses, so the code can go live before the domain is switched.
- Pages is published by a workflow, so the domain is set in the repo's Pages settings. No `CNAME` file is needed.
- `pickleme.app` DNS is at Namecheap and is parked. Its MX and SPF records are for Namecheap email forwarding: keep them.
- `admin-resend-verification` only accepts known sites, so it must allow `https://pickleme.app`.
- The sign-in email button uses `{{ .RedirectTo }}`. If the new address is missing from Supabase's Redirect URLs, Supabase
  falls back to the Site URL and the button breaks. Add it before cutover.

## Stage 1: Prepare (players see no change)
1. Merge the "Ready for pickleme.app" PR, then check the current site still works.
2. GitHub → profile **Settings → Pages → Add a domain** → `pickleme.app`. Add the TXT record it shows at Namecheap, then
   click **Verify**. Do this before step 3 so nobody else can claim the domain on GitHub Pages.
3. Namecheap → Domain List → `pickleme.app` → **Advanced DNS**. Delete the URL Redirect record on `@` and the parking CNAME
   on `www`. Keep the email forwarding settings. Add:

   | Type | Host | Value |
   |---|---|---|
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |
   | AAAA | `@` | `2606:50c0:8000::153` |
   | AAAA | `@` | `2606:50c0:8001::153` |
   | AAAA | `@` | `2606:50c0:8002::153` |
   | AAAA | `@` | `2606:50c0:8003::153` |
   | CNAME | `www` | `jondoblados.github.io` |

   `pickleme.app` will show an error until cutover. That is expected.
4. Supabase → Authentication → URL Configuration → add Redirect URL `https://pickleme.app/**`. Leave the Site URL alone.
5. Redeploy `admin-resend-verification`. If an `ALLOWED_ORIGINS` secret exists, set it to
   `https://jon.doblados.net,https://pickleme.app`, because the secret overrides the code.

## Stage 2: Cutover (a quiet time with no game about to start)
`.app` sites only load over HTTPS, and GitHub issues the certificate after the domain is set. Old links may already be
forwarding by then, so PickleMe could be unreachable until the certificate is ready.

1. Repo **Settings → Pages → Custom domain** → `pickleme.app` → Save. Wait for the certificate, then tick **Enforce HTTPS**.
2. Open an old link, `https://jon.doblados.net/pickleme/?game=<id>`. It must land on `https://pickleme.app/?game=<id>`.
   GitHub's docs don't confirm this for an account whose main site also has a custom domain. If it fails, publish a
   redirect page at `/pickleme/` in `jondoblados.github.io`, or undo step 1.
3. Supabase: Site URL → `https://pickleme.app/`. Edge Function secret `APP_URL` → `https://pickleme.app/` (keep the final `/`).
4. Test: sign-in by code and by button, a game link, an invite link, sharing a roster, resending a confirmation, and a
   waitlist promotion email.
5. Merge the follow-up PR (email footers, privacy page, README), paste both email templates into Supabase, and tell the groups.

Everyone signs in once on the new address, because browsers keep sign-ins per site. Remembered choices, such as the selected
group and a saved PayNow number, also start fresh on each device.

## Rollback
Remove the custom domain in the repo's Pages settings, then set the Site URL and `APP_URL` back. No code or data to restore.

## Email sender (separate, any time)
Email keeps sending from `pickleme.doblados.net`. To move it: verify `mail.pickleme.app` in Resend, create a key for it, then
update the Supabase SMTP sender and password, and the `RESEND_API_KEY` and `PROMOTION_FROM` secrets.

## Afterwards
Keep the old redirect for good. After 30 days, remove the old address from Supabase's Redirect URLs.
