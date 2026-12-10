# Quality, stress and security check — 2026-12-08

Branch `qa-2026-12-08`. Protocol 13 → **14** (the update format changed: backend first, then the website).

## What was tested

| Check | How | Result |
|---|---|---|
| Full office | `npm run stresstest`: 50 people (the server's limit) on a local server, cloud services off. 12 in a closed, locked meeting on floor 4 (with a knock and admit), 20 in an IT auditorium town hall, pool and chess on floor 3, 10 people walking/sprinting/jumping on every floor, 6 riding the lift, chat in both meetings, and one client flooding the server. | Passes. Everyone kept getting updates every ~100 ms (99% within 107 ms, worst 122 ms); a 51st person is refused cleanly; meeting chat never leaks outside the room; nobody dropped. |
| Dropped connection | The stress test cuts one meeting member's connection mid-meeting. | They come back within seconds to the same seat; nobody else sees them leave. |
| Long run | 5 minutes at full load, server memory sampled every 20 s. | No leak: heap moves between 33 and 60 MB and ends where it started. |
| Existing 50-person test | `npm run loadtest:building` | Passes. |
| Staff | A simulated 24-hour day for all 33 staff with someone on every floor. | Nobody stuck, off the floor or out of bounds; staff work costs 0.08 ms per tick. |
| Floor changes in the browser | Four laps of all five floors in the preview. | Same mesh/material/texture count after every lap, memory flat: no leak. |
| Security | Code review of the server, sign-in, chat, links and admin calls; package audit; Supabase advisors; live probes of ooooffice-server (other websites, creating rooms, fake tokens). | See below. |

## Found and fixed

1. **Talking to staff and resigning at chess threw you out of the live office.** The server did not list those two
   actions, and Colyseus disconnects anyone who sends an unknown message. Fixed; the list now lives in one place
   (`PLAYER_ACTIONS` in `shared/engine.ts`) and `tests/messages.test.ts` fails if the website ever sends something the
   server does not accept.
2. **A full office needed more CPU than the free Render plan has.** The server built and serialised a separate update for
   every person every 100 ms. It now builds one per audience (everyone on a floor sees the same thing) and serialises
   it once. Server CPU at 50 people: 0.23–0.28 → 0.11–0.15 of one core.
3. **Each person downloaded up to 27 KB/s** (about 100 MB an hour each, against Render's limited free allowance for outgoing data). Staff now
   arrive as short position updates when they only walk, games one table at a time, and floors without games send
   none. Now 3.5–4 KB/s per person, about 6× less. (This is the protocol 14 change.)
4. **A brief Supabase hiccup would have thrown everyone out.** The minute-by-minute sign-in re-check treated any error as
   "signed out". Now only a definite refusal (bad/expired token, removed account) removes someone; an outage keeps
   everyone in and checks again next minute. The check runs every 60 s instead of 15 s (admin changes still apply at
   once), and the owner's account is no longer re-written on every check.
5. **A dropped connection meant rejoining by hand.** The server now holds your place for 20 s and the app reconnects by
   itself ("Connection lost. Reconnecting…" → "Reconnected."). Closing the tab still leaves at once.
6. **Rate limits.** Per-address limits on the API (300 per 10 s) and on joining (100 per 10 s), generous because a team
   may share one office network. Full snapshots are limited to one per 2 s per person (they are the costliest thing
   to send). Junk or expired tokens are refused without asking Supabase, and a refused token is not re-checked for a
   minute.
7. **Package with a known flaw:** `ws` 8.22.1 (a memory-exhaustion bug) updated to 8.23.1.
8. Smaller: "Team sign-in is not configured" was shown when you simply weren't signed in; malformed requests now get a
   plain message instead of an internal error text.

## Checked and fine

- The database: row-level security is on for every table and the browser has no table access at all; only the server
  (service role) reads and writes. Supabase's "RLS enabled, no policy" notice is this deny-all design.
- Only verified Google accounts get in; new accounts wait for approval; admin calls check roles on the server.
- Live server: other websites are refused, nobody can create extra offices, fake tokens are refused.
- Voice tokens last 15 s, allow only a microphone and only the room the server picks.
- Chat is cleaned and limited to 500 characters; nothing on the page is inserted as raw HTML.
- No secrets in the repository; the website only carries public identifiers.

## Still open / recommendations

- **Render plan.** At 50 people the server now needs ~0.11–0.15 of a fast laptop core; Render's free plan gives 0.15 of
  a slower one. Comfortable for roughly 20–30 people at once; for a full 50, the Starter plan (0.5 CPU, no sleeping)
  is the safe choice. The keep-awake job uses ~744 of the 750 free hours a month.
- **`nanoid` 2.1.11 inside Colyseus 0.16** (flagged by `npm audit`): only Colyseus uses it, always with a fixed length
  of 9, so the reported bugs (zero/negative/fractional sizes) cannot happen. The fix is Colyseus 0.18, a larger
  upgrade for another day.
- **Content-Security-Policy: added (2026-12-10).** `src/security-policy.ts`, as a `<meta>` tag in production builds
  (GitHub Pages cannot send headers). Only the site's own scripts may run; the page may talk only to Supabase, the
  office server, LiveKit Cloud and Google Fonts. Checked on the production build (3D office, Your look, fonts: no
  violations); voice is checked live.
- **Supabase** (optional): email/password sign-in can be switched off under Authentication → Providers without
  breaking anything (the app only uses Google, and the server already refuses non-Google accounts).
- **Render plan**: staying on the free plan (the user's choice, 2026-12-10).
- Real two-person voice and privacy test (doors, locked meetings, lift) is still the one thing only people can test.
- Small screens: panels overlap below ~400 px wide; part of the phone version.
