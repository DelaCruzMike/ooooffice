# Ooooffice — notes for Claude

Ooooffice is a browser-based, multiplayer 3D virtual office for one team (up to 50 people in one building). React + Babylon.js frontend, one authoritative Colyseus server, Supabase for accounts/memberships, LiveKit Cloud for voice. The project moved from Codex/ChatGPT to Claude Code on 2026-12-01. `HANDOFF.md` and `reports/` hold the full history; read the newest `reports/*/REPORT.md` before changing a floor.

## How the user works

- Build locally, give the user a **no-login local preview**, and deploy only after they say so. Pushing to `main` is a live deploy.
- After every local update that passes tests, commit and push it to its **own branch** so nothing lives only on the laptop.
- The user writes in plain language and often sends screenshots; confirm what you understood when a request is ambiguous.

## Commands

    npm test                      # node:test suite (262 tests on 2026-12-29)
    npm run typecheck
    npm run build -- --base=./          # relative paths: works on ooooffice.org and github.io
    npm run dev -- --port 5177    # local preview
    npm run loadtest:building     # isolated 50-client local load test
    npm run stresstest            # 50 people: locked meeting, town hall, games, lift, a flooding client, a dropped
                                  # connection; reports update gaps, server CPU/memory, data per person (STRESS_SECONDS)

Preview links (dev only, no login; `preview-at=x,z,facingDegrees` jumps to an exact spot). Any `preview-…` link shows the building as someone signed in; the plain address http://127.0.0.1:5177/ is what a visitor sees (lobby only, company picker, with a preview-only "go in without logging in"):
- Lobby: http://127.0.0.1:5177/?preview-floor=G
- IT: http://127.0.0.1:5177/?preview-floor=1&preview-room=it-common
- Admin & HR: http://127.0.0.1:5177/?preview-floor=2 (add &preview-time=10:00 to see the staff at any time of day)
- Chatting & Sales: http://127.0.0.1:5177/?preview-floor=4 (production floor west entrance: &preview-at=12,0,90)
- Social Media: http://127.0.0.1:5177/?preview-floor=3 (lift hall) or &preview-room=lounge

## Building

Five stops: G Lobby, 1 IT / Engineering, 2 Admin / HR, 3 Social Media / Marketing, 4 Sales / Chatting (the largest: 520-seat production floor, 100-seat QA, triple Commons). New department floors use the six shared room templates in `shared/department-interiors.ts` (see `docs/department-room-defaults.md`) with their own floor plan; no two floors are copies.

Key places: `shared/it-plan.ts`, `shared/sm-plan.ts`, `shared/hr-plan.ts` and `shared/sales-plan.ts` (floor plans; floors 2 and 4 furniture in `shared/hr-floor.ts` and `shared/sales-floor.ts`), `shared/world.ts` (floor 3 furniture, games, `PROTOCOL_VERSION`), `shared/building.ts` (floors, roles, access), `shared/lobby.ts`, `shared/npcs.ts`, `shared/chat.ts`, `server/OfficeRoom.ts`, `src/scene.ts`, `src/render/*`, `src/voice-session.ts`.

## Deploying

- Push to `main` runs `.github/workflows/pages.yml`: tests, build, then **waits for the backend `/health` to report the same protocol** before publishing to GitHub Pages: https://ooooffice.org (custom domain, Cloudflare DNS on the user's personal account; the old https://delacruzmike.github.io/ooooffice/ address redirects there once the custom domain is set).
- Render (`ooooffice-server`, service `srv-dbn6vf6c6qcc73crcd3g`, workspace "Michael's workspace") says auto-deploy is on for `main`, but it has never fired: every deploy so far was triggered manually. After pushing, check the deploy list; if nothing is queued, trigger the deploy with the Render connector, then confirm https://ooooffice-server.onrender.com/health shows the new protocol.
- Every push to `main` makes a new build and shows everybody in the office the update message. Do not push notes alone to `main`; keep them on a branch until the next release.
- If the Pages run timed out waiting for the backend, push again or re-run the workflow once the backend is live.
- Any change to shared geometry, movement or messages needs a `PROTOCOL_VERSION` bump in `shared/world.ts` **and** the matching number in the Pages workflow check. Backend goes first, frontend follows.
- Roll back frontend and backend together to the previous release commit.

## Safety

- Never commit or print secrets. Only public identifiers belong in `src/service-config.ts`; service-role and LiveKit keys live on Render only. The repo is public.
- Never set `NODE_ENV=test`, `ENABLE_LOAD_TEST` or `LOAD_TEST_KEY` on Render.
- Supabase changes go through migrations in `supabase/`; row-level security stays on and the browser never touches tables directly.
- Keep the microphone fix: prepare tracks and audio context before attaching gain/gate processors.
- The website has a Content-Security-Policy (`src/security-policy.ts`, added to production builds by `vite.config.ts`; GitHub Pages cannot send headers). It allows only the site's own scripts and these services: Supabase, the Render server, LiveKit Cloud, Google Fonts. Anything new the browser must reach (another API, CDN, image host) has to be added there or it will be blocked.
- Ad blockers read addresses too. EasyPrivacy blocks `onrender.com/health`, so on 2026-12-30 nobody with a blocker could join ("The office could not be reached"). The website therefore never calls `/health` (a test keeps it so); that address is for the publish check and the keep-warm job. When somebody cannot get in but their Google sign-in works, look at the lists first (easylist.to), then at Supabase's logs: a join shows there as `GET /auth/v1/user` from `node`.
- Every action the website sends must be in `PLAYER_ACTIONS` (`shared/engine.ts`): Colyseus disconnects a client that sends an unregistered message. `tests/messages.test.ts` checks this.
- Sign-in checks: throw `AccessDenied` (server/services.ts) only for a definite refusal; any other error is treated as a passing outage and nobody is removed.
- Updates are per audience (`OfficeEngine.audience`) and diffed per person (`shared/sync.ts`: players and staff as motion tuples, games per table). A dropped connection is held for 20 s (`OfficeRoom.onLeave`) and the app reconnects by itself (`src/network.ts`).

## Moving, jumping and the lift

- Your own character moves in small numbered steps (`shared/movement.ts`). The browser takes a step at once (`src/prediction.ts`) and sends it; the server takes exactly the same step (`StepQueue`, at most as fast as time passes) and answers with your place after it (`you` in the updates). Both must run the same code: any new rule about where people may walk goes into `walk()`, never only into the engine or only into the scene. The old way (a held direction) is kept for the local preview and load tests.
- `tests/movement.test.ts` plays a phone-like connection at 14, 30, 60 and 120 pictures a second. When testing by hand through an artificial delay, keep the messages in order: a real connection never swaps them.
- Buttons used while the other thumb holds the walking stick need `press` or `tap` from `src/touch.ts`: browsers make no click of a second finger.
- The lift panel shows what the lift itself says (destination and queue); a floor lights up the moment it is touched, also while moving.

## Games

Each game has its own panel in `src/` (`PoolPanel`/`PoolTable`, `BowlingPanel`/`BowlingLane`, `DartsPanel`, `ChessPanel`, `Connect4Panel`); `GamePanel` only routes. Rules live in `shared/sports.ts` (pool, bowling) and `shared/engine.ts`; physics in `shared/sports-physics.ts` (one pool simulation per table). Every game's state is keyed by activity id (`games.pool[id]`, `games.chess[id]`, …), so every table, board and lane is independent; each pool table and bowling lane has its own physics. In the local preview one person plays every seat (pool placeholders are `guest-N`). Game state is per floor: `games` (SM), `itGames`, `salesGames`. Tests: `tests/pool.test.ts`, `tests/board-games.test.ts`, `tests/darts.test.ts`.

## Visitors and companies

- The lobby is open to everyone without a login; a visitor is alone in their own local copy (`LocalPreview`, `approved:false`) and does not connect to the server. Going upstairs (the lift by button or on foot, or "Log in to your company") opens `src/CompanyPicker.tsx`: pick a company, then log in with Google. The pick survives the trip to Google in `src/company-entry.ts`.
- **Every company has its own office** (groundwork, released 2026-12-29). On the server that is one `OfficeRoom` per company (`offices`, `openOffice`), opened when somebody comes in; all but the first close after ten minutes without anyone, because the free Render plan pays for every open office. A route finds its office through `officeOf(req)`, never through a global. What is stored per company goes through `configKey(company, key)`, voice channels through `voiceRoom(company, zone)`, tasks through `taskStoreOf(company)`. The first company (`HOME_COMPANY`) keeps its old names without a prefix.
- `OfficeRoom.onJoin` refuses somebody of another company, even with a valid login and room id. `tests/more-companies.test.ts` is the list of what has to stay apart: add to it with every new thing that is stored or sent.
- An address belongs to one company. Somebody new is put at the door of the company they pick (`enterCompany`), and may pick another one as long as nobody let them in.
- The first company is written down in `shared/companies.ts` (logo, colours); others are in the table `companies` and reach the picker through `GET /companies`. A company starts hidden and is reached with its own link (`?company=its-id`) until "Show in the lobby" is ticked.
- **The owner of the app** (`APP_OWNER_EMAIL` on Render: the user's own account and their company account as co-owner, set 2026-12-29) gets one more page in the console, Companies (`src/CompaniesPage.tsx`, `server/companies.ts`): add a company with its first owner, invite an owner, show it in the lobby. It shows owners and a head count, never who works there. An owner of a company is not the owner of the app.
- **Showroom**: `/?showroom` is the whole building with a made-up company, on the public site too: no login, no server, nothing kept (`SHOWROOM` in `src/App.tsx`). This is the only way sample data shows up outside development.
- **Onboarding a new company** (to be designed with the user; their key points of 2026-12-29): how many people will use the office, the layout and how many floors, and who gets access to what. Adding a company today asks only for a name and a first owner.
- Every company gets the same building for now, including the room names and the staff characters of the first one, and the same limit of 50 people at once. Own floors, names, characters and logo per company are not built.
- Database: `supabase/migrations/20261229090000_more_companies.sql`, after `20261227090000_company_admin.sql`. Both applied to live Supabase on 2026-12-29.
- The lift refuses anyone not approved (`Elevator.action`, `OfficeEngine.liftRefused`), also signed-in people still waiting for approval.

## Admin console

- `src/AdminConsole.tsx` + `admin.css` (toolbar shield, or Settings > Office): an app of its own over about 90% of the screen, with pages Overview, Members, Departments & roles, In the office, Work links. **Every edit is a separate window on top (`Popup`), never a form in the page** (user's decision, 2026-12-29). No reports. Only owners, department heads, floor managers and social media managers can open it; each sees only the people and pages they are responsible for.
- Four departments, each with its own roles (user's list, 2026-12-29); there are no teams, somebody's job is their role. The roles of Sales / Chatting, Admin / HR and IT come from the company's own employee list (2026-12-29) and are only a starting point: heads change them in the console. Department heads, floor managers and SMMs add and change the roles of their own departments; departments themselves need company-wide access.
- All rules are in `shared/company.ts` and `shared/permissions.ts`, used by the server, the console and the preview alike. `domain` is what somebody is responsible for: a head or SMM their department, a floor manager the departments on `managedFloors`, anyone with `wide` the whole company. Nobody can change their own access, give more than they have, or touch another leader; only an owner can do that and decide what the leading roles may do. Roles made by an administrator never open the console (permissions marked `leaders` cannot be ticked for them).
- Check a permission with `may(player,'…')`, never with `role`. `role` (`owner`, `administrator`, `member`) is only kept so the older server and database stay readable (`rowOf`, `memberOf`).
- "Invite" only gives a Google address access; nothing is emailed. The console offers a text to pass on.
- Server: `server/company.ts`, `server/services.ts` (`Identity.access`, `companyOf`), routes in `server/index.ts`. A change counts at once for people already inside (`OfficeRoom.refreshAccess`). Two administrators changing the structure at once: the second is asked to look again (`version`). A new name for a department or role goes along to its people and rooms (`save_company`, `OfficeRoom.renameRooms`).
- A room is kept for a department by its name, or for one role as "department · role" (`roleInDepartment`, `roomOpenTo`); they still need access to the floor.
- Database: `supabase/migrations/20261227090000_company_admin.sql` (live since 2026-12-29).
- Preview: any `preview-…` link opens it with a made-up company (`src/preview-company.ts`); `&preview-role=owner|head|floor|smm|member` shows it as that person. On the local test server, test names starting `om-` `head-` `floor-` `smm-` get those roles and `new-` is still waiting to be let in. `app-` is the owner of the app, and `two-` in front (`two-om-boss`) puts them in a second, made-up company.

## Settings

- `src/SettingsWindow.tsx` + `settings.css`, behind the gear: set up like a game's (user asked for Steam / Dota 2): dark, categories that fold out on the left with a search box, lines on the right with the label left and the control right. A new setting is one `Setting` entry in a category; the search finds it by itself. What depends on the place or on permissions comes from `officeSettings` / `accountSettings` in `App.tsx`. Sound devices and the microphone test: `src/audio-panel.ts`.

## Schedule

- `src/ScheduleWindow.tsx` (toolbar, People, task dashboard): **Who is in** and **Schedules**, made after the Schedules page of the user's own Core. Rules in `shared/schedule.ts` (what counts on a day, CSV) and `shared/schedule-board.ts` (who may see and change what, who is in); one route, `POST /api/schedule`, with or without an `action`.
- One schedule: person, first and last day, hours, weekdays, temporary, paused. A temporary one (62 days at most) goes before the usual ones for its dates. Two of the same kind cannot count on the same day. Without days there are no hours to keep.
- Who works a shift follows from the schedules (`planned`, `onShift` in `shared/shifts.ts`): somebody is on the shift they spend most of their hours in. When schedules change during a shift, its open recurring tasks move to whoever works now (`passOnShift`).
- Hours are set from above in one's own department; an owner, or a leader with company-wide access, for everyone below. "In" means: in this office right now; nothing about it is stored. Why somebody is away is not shown there.
- `task_rota` is the old table of weeks. The server no longer uses it; it stays until the release has proven itself.

## Task dashboard

- `src/TaskPanel.tsx` is the drop-down under the room name; `src/TaskDesk.tsx` the window behind it (Overview, Shifts, Recurring tasks, History). It follows the social media team's own task sheet and its script. Everyone let in has a board; the bar stays away while there is nothing on it for them.
- **Tasks only go down, inside one's own department (user's decision, 2026-12-29).** `taskLevel` in `shared/tasks.ts`: owner 4, head 3, floor manager and SMM 2, a role with `tasks-assign` 1, everyone else 0. Never up, never to an equal, never to another department; passing on your own task is a handoff. An owner whose department does not exist covers all of them, so give owners a real one.
- Shifts are Manila time, 9 to 9; a night shift counts for the day it starts on (`shared/shifts.ts`). Recurring tasks of a shift are handed out when somebody who works it or runs people there first looks, also to those who are not in yet, in turn and first of all to whoever works at that time, only to the role they are for (`role`), from their first day on (`startsOn`), each occurrence once (`recurring`, unique in the database). Done closes them without a check; a one-off task waits for somebody above. A finished task that was not finished can be returned under History and stays on record (`flag`).
- Covering a shift moves its open tasks and waiting handoffs along; planning covers and changing the recurring tasks is for whoever runs the department. Covering and handing over is between people with the same role.
- The letter T opens and closes the drop-down. The tasks stand on top; the form for a new one only drops down from New (user's wish, 2026-12-30). The office is on its own since December 30, 2026, 9 PM: it is not kept in step with the sheet.
- All changes go through `shared/task-board.ts`, on the database (`server/tasks.ts`) or on memory (tests, local test server, preview), so the rules are the same everywhere. Two people changing one task at once: the second is asked to look again (`version`).
- **Bring in tasks** (`shared/task-import.ts`, History, owners only): one file with old tasks, their past, shifts and recurring tasks. Numbers up to 10000 are for those, new tasks start at 10001. The same file can be sent again; what is there stays. The local preview takes a real file too and shows it without sending anything.
- Database, all applied to live Supabase: `20261226190000_task_board.sql`, `20261229200000_task_sheet.sql` (2026-12-29, with protocol 18) and `20261230100000_schedules.sql` (2026-12-30, with protocol 19).
- The repo is public: never put the sheet's real names, tasks, schedules or templates in code, tests, sample data or reports. The converted file and the converter are on the user's computer, next to this folder, in `Task import`.
- Preview: any `preview-…` link shows the board of whoever runs the department; `&preview-role=smm` and `&preview-role=member` the others.

## The app, without a store

- **Free, no Google Play (user's decision, 2026-12-26).** People get one link: https://ooooffice.org/app (`public/app.html`, `app-page.js`; in the local preview `/app.html`). It puts their own device first: Android (Chrome's Install, or the file `ooooffice.apk`), iPhone (Safari, Add to Home Screen; there is no free installation file for iPhones), computer (Chrome, Edge, Safari).
- `android/` is a small app (`org.ooooffice.app`, permanent) that opens ooooffice.org full screen in the phone's own Chrome (Trusted Web Activity). Not a web view: Google blocks its sign-in there. Read `android/README.md` first. **Raise `android/version.txt` with every change to it.** `pages.yml` builds it with the secrets `ANDROID_KEY` / `ANDROID_KEY_PASSWORD` and puts it on the website together with `version.json` and `.well-known/assetlinks.json`; without the secrets a release simply has no installation file.
- **Updates pop up** (`src/app-update.ts`, `src/UpdateCard.tsx`): every build has its own name in `version.json`; an open office looks every 5 minutes, when it comes back into view, and every 15 seconds while joining fails. "Update now" reloads and leads back to the same company and place (`OfficeConnection.stepOut`). Preview: add `&preview-update=website` or `&preview-update=app`.
- From 2027 Google wants to know who made every Android app, everywhere: a free account covers 50 phones (`android/README.md`). Google Play texts and pictures are parked in `docs/play-store/`.

## Accounts and hiding people

- Written pages: `public/privacy.html`, `terms.html`, `delete-account.html` (no scripts, `pages.css`). They promise things: chat is not saved, voice never recorded. Change the page when the behaviour changes. They name support@ooooffice.org.
- Deleting your own account: Settings > Account, or ooooffice.org/#delete-account. `server/account.ts` takes the person out of the office, then calls the database function `forget_person` (membership gone, tasks keep an alias), then removes the sign-in. The last owner cannot. **A new table or column that holds a person must be added to `forget_person`.**
- Hiding somebody is on your own device only (`src/hidden-people.ts`, by account id; `ChatMessage.from`).
- Reporting people was taken out on 2026-12-29 at the user's request, with its list, buttons and routes (last version: branch `company-admin-2026-12-26`). The empty table `reports` stays in the database, and `forget_person` still covers it. An app store would ask for a way to report people: bring it back before publishing in one.
- Database: `supabase/migrations/20261226230000_accounts_and_reports.sql`.

## Characters

- **Style (user's decision, 2026-12-26): block people, only 10-20% softer.** A realistic version was built and rejected as "creepy"; do not go back to it. It is parked on the branch `realistic-people-2026-12-26`, never for release.
- `src/render/soft-body.ts` builds soft-edged shapes (`loft`, `ball`, `block`, `cord`, `wrap` for open jackets) with shading painted into the colours. `src/render/avatar.ts` puts a whole person into one mesh on an 11-joint skeleton, so elbows, knees and skirts bend instead of coming apart. Poses still just turn the joint nodes (`leftArm`, `rightElbow`, …); `alive` adds the walk, breathing and weight shifts, `smooth` glides between poses.
- Things staff wear go through `SoftBody` onto `avatar.torso` or `avatar.head`, using `avatar.chest(x,y)` for the front of the body (`src/render/npc.ts`). Things in the hand hang on `rightElbow` at y -0.4.
- Floor shadows: `AvatarRig.cast` draws the same mesh pressed flat along the room's light, for people within 14 m (8 m on Low graphics). The stencil stops overlapping limbs from darkening twice and keeps shadows off other people.
- Preview: http://127.0.0.1:5177/?preview-floor=G&preview-at=0,8,180&preview-lineup=1 shows six different looks in a row; `&preview-crowd=50` on floor 3 checks speed. People more than 18 m away are posed every third frame, and anything over 28 m is not posed at all, so move yourself, not only the camera, when checking.

## Phones and tablets

- All touch layout lives in `src/phone.css` (after `styles.css`). Touch = `(pointer:coarse),(max-width:900px),(max-height:550px) and (orientation:landscape)`, the same query as `TOUCH_QUERY` in `src/device.ts` (a test keeps them equal); phone upright = `max-width:600px`; phone sideways = `max-height:550px` landscape, whatever the pointer says, because many phones are wider than 900 sideways and some report a mouse. `.touch-only` / `.keys-only` swap wording. Check new screens at 375x812, 812x375, 914x411, 320x568, 768x1024 and a desktop size.
- `src/device.ts`: keyboard height, keep-screen-on while in the office, home-screen install. `src/sharpness.ts`: phones start sharp and drop resolution only when frames are slow; computers keep the old fixed rule.
- Returning: a person whose connection dropped comes back to where they were for 10 minutes (`OfficeRoom.remember`, `OfficeEngine.comeBack`; doors and permissions are checked again). The app rejoins by itself when the phone is unlocked.
- Phones run in landscape only (user's decision, 2026-12-26): `useHeldUpright` + `src/TurnPhone.tsx` cover the office while a phone is upright. Android is switched to full-screen landscape from a tap (`goSideways`); iPhones do not let a website do that. Tablets may be used either way up.
- Installable: `public/manifest.webmanifest`, `public/icons`. There is deliberately no offline service worker: it could keep serving an old version after a release.

## Floor plans

Rooms are cut to their contents and share walls; see `docs/department-room-defaults.md` (fitting, elevator standard, NPC spacing), `tests/it-fitment.test.ts` and `tests/sm-fitment.test.ts`. Floors 1 and 3 both run on the shared floor system in `shared/building.ts` (areas, generated walls, `floorStep`, `buildFloor`); the Commons and meeting-room arrangements are shared in `shared/commons-layout.ts`.

## Still open (as of 2026-12-01)

- Real multi-person voice/privacy acceptance test (doors, muted rooms, elevator, reconnects).
- Long-session resource/memory cleanup measurements.
- Full room-by-room visual and NPC walkthrough.
- Phone version on real devices (iPhone Safari, Android Chrome): on-screen keyboard, voice, sign-in from the installed app, battery and heat.
