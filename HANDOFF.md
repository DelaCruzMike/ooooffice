Continue the existing **Ooooffice** project. This is a handoff from Codex Desktop. Inspect the existing implementation before changing anything; do not rebuild the application from scratch.

## Workspace and source of truth

Project folder:
`/Users/michael/Documents/ChatGPT/Socmed Ooooffice/ooooffice`

Read first:
- `reports/office-life/REPORT.md`
- `reports/office-life/DEPLOYMENT.md`
- Applicable `AGENTS.md` instructions, if present
- `package.json`
- `.github/workflows/pages.yml`

The reports include implementation details, changed files, commands, measurements, limitations, and rollback instructions. Screenshots and test logs are under `reports/office-life/`.

The original latest feature brief is available at:
`/Users/michael/.codex/attachments/9baa4dc6-573d-4558-ac99-756f729a8794/Pasted text.txt`

The pasted text is my project request; screenshots are visual references. Read the brief to audit completeness rather than assuming the completion report proves every requested detail.

**All deployment and test facts below were verified on November 8, 2026. They have not been rechecked as of this November 17 handoff. Verify current repository and production state before relying on them.**

## Last verified deployment

- Repository: `DelaCruzMike/ooooffice`
- Production branch: `main`
- Frontend: https://delacruzmike.github.io/ooooffice/
- Backend: https://ooooffice-server.onrender.com
- Health endpoint: https://ooooffice-server.onrender.com/health
- Deployed commit: `6466c1b92044e8a850a7aa57bd15fa542d4ed443`
- Commit title: `Expand IT amenities, lobby life, scoped chat and keyboard elevator controls`
- Multiplayer protocol: **6**
- GitHub Actions run: https://github.com/DelaCruzMike/ooooffice/actions/runs/42419055883
- Render workspace: **Michael’s workspace**
- Render workspace ID: `tea-dbn4v32fngtc73b3csk0`
- Render service ID: `srv-dbn6vf6c6qcc73crcd3g`
- Render deployment ID: `dep-dbnq2v3l550s73fsr49g`
- Render dashboard: https://dashboard.render.com/web/srv-dbn6vf6c6qcc73crcd3g
- Supabase project reference: `nzshpswzgpfkqurequfo`

Render reached `live`; GitHub Actions and Pages publication succeeded. Verified health response:
`{"ok":true,"protocol":6,"accounts":true,"voice":true,"voiceReady":true,"loadTesting":false}`

Public lobby rendering was verified with no captured browser console errors. That browser check used the public local-preview entry, not an authenticated multi-user voice session.

The release required **no new database migration or credential changes**. Earlier high-rise membership migrations already existed; inspect them before proposing further schema changes.

During the prior session this local project did not have a `.git` directory. Source was published through the GitHub connector. Verify this now. If Git is still absent, preserve local files and reports, compare against the remote, and establish a proper checkout without overwriting local work. Do not assume local files exactly match current `main`.

`package.json` still reported `0.4.0`; use commit and protocol identity to distinguish the newer deployed release.

## Existing building systems to preserve

The application has one authoritative multiplayer building server with a **50-connected-user limit across the entire building**. NPCs do not consume player slots.

Five stops:
- G: Lobby
- 1: IT
- 2: Administration & HR
- 3: Social Media / Marketing
- 4: Chatting / Sales

Floors 2 and 4 intentionally remain finished landings/corridors with “under preparation” treatment. Do not invent department rooms without a new request.

Preserve:
- Local lobby preview and authenticated shared-lobby entry
- Pending visitor restrictions, approval flow, owner/admin/member roles
- Floor-access and floor-manager grants enforced server-side
- Existing Social Media room identifiers, saved settings, and layout
- Inventory URL persistence and authorization
- Shared elevator, five-person capacity, permissions, queue, and synchronized travel
- Floor-aware snapshots, movement, interactions, maps, chat, and voice
- Door-based voice privacy and muted-room overrides
- Billiards, darts, bowling, cameras, emotes, customization, presence, and invitations
- Microphone fix: prepare tracks and audio context before attaching gain/gate processors

Do not expose production credentials or enable development authentication/test modes in production.

## Latest implemented and deployed features

### IT floor
- Expanded footprint approximately 87.5 × 64.
- Preserved west elevator landing and original seven room IDs:
  Department Manager, Server Room, Storage Room, Engineering and Developer Room, Lead Engineer Office, EA — Krams, EA — Augustine.
- Added Pantry, Common Area, Sleeping Quarters, IT Employees Room, and a narrow Veranda, giving twelve registered locations.
- Engineering has **14 complete workstations in seven back-to-back pairs**.
- IT Employees Room has a separate **14-workstation/seven-pair arrangement**.
- Six functional beds with floor-aware rest/stand interactions.
- Pantry appliances and dining furniture, common seating/screen, stocked storage, private-office furnishings.
- Manager cats Wesley, Nami, and Oli retained.
- Shared room registry connects doors, navigation, signage, minimaps, settings, chat, and voice.
- Glass boundaries and veranda safety collision; staff routing excludes the veranda.

### Lobby and environment
- Lobby expanded from 30 × 26 to 44 × 34; ceiling raised from 3.4 to 7.
- Reception, seating clusters, refreshment counter, plants, lamps, umbrellas, bins, and large aquarium.
- Receptionist interaction provides directory, elevator guidance, and access-request flow.
- Four server-driven ambient lobby characters.
- Procedural low-poly city, roads, trees, four animated vehicles, and five street pedestrians.
- Exterior is scenery, not a playable exit.
- Social Media received decoration without relocating walls or recreation systems.

### NPCs and audio
- Chester, Jay-R, Raymond, Ate Neko, and Ate Minda have unique authoritative identities.
- Jay-R and Ate Minda initially occupy IT.
- Staff change floors through off-screen schedules when nearby observers are absent; they do **not** physically ride the passenger elevator.
- Navigation respects collision, closed doors, reservations/separation, and room permissions.
- Joms patrols and occasionally plays a strapped guitar with synchronized animation.
- Guitar sound is an original synthesized arpeggio, with distance attenuation and music/master controls; it is not a sampled acoustic recording.
- Guard hats use pure-black material; baton alignment and shout poses were improved.
- Guard bubbles use synchronized timing and cached rendering.
- All new art and audio are procedural; no downloaded copyrighted songs or character assets.

### Text chat
- `shared/chat.ts` resolves channels from authoritative floor, physical room, or cabin.
- Room text channels are independent of door-based voice privacy.
- Server rejects stale/missing zones and routes messages only to matching occupants.
- Rate limit: one message per 800 ms. Maximum length: 500 characters.
- Plain-text rendering; no HTML execution.
- Bottom-right panel includes channel, sender/time, unread count, collapsed history, and channel-specific drafts.
- Typing pauses avatar input and releases pointer lock.
- Chat is not persisted to the database.
- People panel remains separately available.

### Elevator input
- G and 1–4 select permitted destinations from inside the cabin.
- Up/Down cycles options; Enter confirms.
- Text fields and dialogs do not trigger elevator shortcuts.
- Queue and destination remain visible; mouse controls remain.
- Escape hides the panel, but browser pointer-lock behavior may require clicking to resume mouse-look.

## Important source files

New modules:
- `shared/chat.ts`
- `src/ZoneChat.tsx`
- `src/ambient-audio.ts`
- `src/render/office-life.ts`
- `tests/office-life.test.ts`

Related implementation:
- `shared/building.ts`
- `shared/world.ts`
- `shared/engine.ts`
- `shared/npcs.ts`
- `server/OfficeRoom.ts`
- `src/scene.ts`
- `src/preview.ts`
- `src/network.ts`
- `src/App.tsx`
- `src/BuildingPanel.tsx`
- `src/AudioSettings.tsx`
- `src/audio-settings.ts`
- `src/render/art.ts`
- `src/render/building-art.ts`
- `src/render/npc.ts`
- `src/styles.css`

The report lists all 24 changed source/test/workflow files.

## Completed verification

Last recorded results:
- **75 automated tests passed**, retaining the previous 69 cases with relevant expectations updated.
- TypeScript check passed.
- GitHub Pages `/ooooffice/` production build passed.
- Existing large lazy physics bundle warning remains.

Two actual local browser clients verified:
- Same-room chat delivery and unread count
- Script-like text rendered as plain text
- No avatar movement while typing
- Isolation between IT Pantry and Social Media Pantry

Browser checks also covered:
- Elevator entry, keyboard destination selection, travel, and arrival
- Typing a floor number in chat did not select that floor
- Lobby, glass street view, IT Employees Room, veranda, and low graphics
- No captured local browser console errors

Final-source isolated **50-client, 60-second load test**:
- Zero disconnects
- Five door cycles
- Five-person elevator admission; sixth entrant rejected
- Synchronized arrival and floor-scoped NPC snapshots
- Average server tick: 2.58 ms
- Peak server tick: 38.38 ms
- Traffic: approximately 11,222 bytes/client/second
- RSS: 244.1 MB
- Heap used: 73.2 MB

Browser spot samples:
- Normal IT: approximately 60.18 FPS / 16.9 ms
- Low-quality lobby: approximately 60.10 FPS / 15.7 ms

These are short samples, **not** sustained benchmarks or a controlled comparison against v0.4.

Evidence:
- `reports/office-life/tests.txt`
- `reports/office-life/build.txt`
- `reports/office-life/loadtest.json`
- `reports/office-life/loadtest-final.txt`
- `reports/office-life/lobby.png`
- `reports/office-life/lobby-street.png`
- `reports/office-life/it-employees.png`
- `reports/office-life/veranda.png`
- `reports/office-life/chat-two-clients.png`
- `reports/office-life/live-lobby.png`

## Unfinished work and limitations

Do not represent these as verified or completed:

1. **Real multi-user LiveKit voice acceptance**
   Test participating clients inside/outside rooms, stationary occupants, open-door proximity, all-entrances-closed privacy, automatic door closures, muted rooms, cabin transitions, permission revocation, stale credentials, reconnect failures, microphone toggling, and device changes.
   Health flags and local synthetic clients do not prove end-to-end audio privacy.

2. **Extended resource measurements**
   Repeated floor changes and longer sessions need measured scene, listener, audio-track, texture, material, and GPU-resource cleanup. No completed long-duration leak study exists.

3. **Exhaustive visual/NPC review**
   Walk through every room and check furniture clearances, every staff prop/pose, independent routines, bubble occlusion/timing, cats/tower interactions, and narrow-passage behavior.
   Some requested decorative details were implemented using generalized procedural assets; audit the original brief for omissions.

4. **Performance depth**
   Extend the short load test and browser spot samples. Do not claim the 60/30 FPS targets across all hardware or a measured v0.4 improvement.

5. **Potential badge-label issue to inspect**
   Earlier review noted a possible hard-coded Social Media department string in staff inspection UI, while rendered NPC departments were floor-aware. Confirm current code and fix only if still present.

6. **Intentional approximations**
   Staff floor changes are off-screen transitions, guitar audio is synthesized, and Floors 2/4 are placeholders. These are documented limitations, not newly discovered regressions.

## Recommended next steps

1. Read repository instructions, both reports, and the original brief.
2. Inspect local files, Git state, remote `main`, current Render deployment, Pages workflow, and backend health. Identify drift since November 8 without overwriting anything.
3. Give me a concise status: current baseline, confirmed gaps, and prioritized next work.
4. Run the baseline tests/type checks/build. Investigate failures before adding features.
5. Audit the original brief against the implementation. Separate missing behavior from unverified behavior.
6. Prioritize voice privacy/microphone acceptance, resource cleanup measurements, and confirmed functional defects.
7. Use isolated local testing for synthetic users and load generation. Coordinate participating-user audio tests when necessary.
8. Update the reports with exact commands, new results, screenshots, and remaining limitations.
9. Prepare any subsequent release as a coordinated frontend/backend change. Do not automatically redeploy the old release simply because this handoff contains its historical deployment approval.

## Local commands

Run from the project folder:

    npm test
    npm run typecheck
    npm run build -- --base=/ooooffice/
    npm run loadtest:building
    npm run dev -- --port 5174

Inspect current package scripts first in case they have changed.

The load test creates an isolated local server with production database/voice services disabled. Development browser tests previously used `NODE_ENV=test`, `ENABLE_LOAD_TEST=true`, a local-only `LOAD_TEST_KEY`, localhost-only `FRONTEND_ORIGINS`, and empty production service credentials. **Never configure those options on Render.**

## Deployment and rollback precautions

The prior implementation and deployment were explicitly approved and completed. This handoff is context for continued work, not a request to repeat deployment immediately.

- Reuse the existing services and Michael’s Render workspace.
- Check for an active/queued automatic deployment before manually triggering another.
- Auto-deploy was enabled but did not queue the November 8 release; a manual trigger was used after verification.
- Pages currently waits for the matching backend protocol before publishing.
- If the protocol changes, update the frontend, backend, and publication guard together.
- Monitor deployment through terminal success and verify public rendering and health; a deployment-trigger response is not completion.
- Never print secrets or replace credentials unnecessarily.
- Prior rollback baseline: `b45c6c997628412d6a7026d60872cf7018c0d0ba`, protocol 5. Roll back frontend and backend together. This latest release added no migration, so no database rollback was required. Re-evaluate if later changes exist.

Work in the existing project, preserve unrelated changes, communicate progress plainly, and clearly distinguish what you inspected, implemented, tested, deployed, or still need users to verify.

## Latest local follow-up — November 17, 2026

Read `reports/office-life/CONTINUATION-2026-11-17.md` and `reports/office-life/VOICE-RELIABILITY-2026-11-17.md` before using the older baseline above. The project now has Git metadata and uncommitted local fixes. Voice lifecycle work is extracted into `src/voice-session.ts`, with twelve new mocked lifecycle regression tests. Current local suite: 91 passing; production build and local browser audio-panel smoke check passed. No follow-up deployment occurred. Real participating-user microphone and privacy acceptance remains outstanding; arrange a shared patched test build first.

## Latest local follow-up — November 20, 2026

The new IT layout is implemented locally for user review. Read `reports/it-layout-2026-11-20/REPORT.md`. Direct no-login preview: http://127.0.0.1:5177/?preview-floor=1&preview-room=it-common . 98 tests and the subpath production build pass. Local protocol is 7; prior voice fixes remain uncommitted and preserved. Nothing was deployed or pushed. **Do not deploy until the user approves this layout.** Real multi-user voice acceptance is still outstanding.

Evening review revisions implemented locally: see the review revision section in the IT layout report. 99 tests pass; no deployment. Preview remains on port 5177.

## Release in progress — November 20, 2026

User approved deployment after moving sound lab flush into southwest Lead Engineer corner (center -32.15,17.9). 99 tests and subpath build passed. Commit `732c2b8814d722af6ed444b38504c046be99247b` pushed to main. GitHub run `44724632931` tests/build passed; publication waits for protocol 7. Render `srv-dbn6vf6c6qcc73crcd3g` in Michael workspace `tea-dbn4v32fngtc73b3csk0` still on commit6466c1b, no queued deploy at check. Automatic review rejected manual trigger for duplicate risk because autoDeploy=yes. Explicit approval requested asynchronously; await answer, recheck deployment queue before retry. Do not claim released. Rollback baseline6466c1b/protocol6, no migration.

## Released — November 20, 2026, 19:09 Manila

User explicitly approved manual deployment after automatic review blocked duplicate risk. Commit 732c2b8814d722af6ed444b38504c046be99247b is live on Render, deploy dep-dc02jrmi0phs73bgq0d0. Health confirms ok=true, protocol=7, accounts=true, voiceReady=true. GitHub Pages run44724632931 publication succeeded. Public lobby rendered without browser errors. Sound lab moved flush to corner. 99 tests/build passed. No migration. Real participating-user audio acceptance remains outstanding. Rollback must coordinate backend/frontend to6466c1b/protocol6.


## 2026-11-26 — Hotel lobby and shared room defaults, local review

Status: implemented locally for review; no commit, push or deployment for this update.

Preview (running on port5177): http://127.0.0.1:5177/?preview-floor=G
Social Media: http://127.0.0.1:5177/?preview-floor=3&preview-room=lounge
IT: http://127.0.0.1:5177/?preview-floor=1&preview-room=it-common

Changes:
- Hotel lobby: wall-fitted reception and rear elevator, cocktail bar left in the arrival view, aquarium right, two-ring chandelier, seven seating groups,42bench positions and4bar stools, reading tables with magazines/newspapers, plants and4bins. Lobby map uses the same arrival orientation.
- Reception collision follows counter front/returns/back, leaving only a fitted staff niche; no rear passage. Aquarium ambience follows its new location.
- Shared sprint speed8.4(up40%); walking remains3.8. Both movement paths use collision substeps<=.12m.
-17Social Media bins across13rooms: pantry2,commons3,veranda2,others1each. IT retains bins in every room.
- Six amenity templates now power both Social Media and IT: commons,pantry,sleeping,manager,small meeting,auditorium. IT now has20privacy beds, pantry lockers, manager aquarium and meeting cabinet. Distinct room placements and personalized IT/SM objects remain. See docs/department-room-defaults.md for future floor integration; Admin/HR and Sales still under preparation.
- Protocol8 and matching Pages backend-health guard prepared, because geometry/speed differ from live protocol7. Future deployment must update backend before publishing matching frontend. Nothing deployed this turn.

Validation:
-105/105automated tests pass, including all rooms/seat/bed/game approaches and all lobby/IT seat exits.
-Production build and typecheck pass; pre-existing large bundle warning remains.
-Browser: no login required; bar left/aquarium right verified; walked/sprinted to elevator, called and entered cabin; sat/stood from lobby bench; IT20-bed room inspected; no browser console errors.
-Screenshots: arrival.jpg,seating.jpg,it-sleeping.jpg.

Local server session19051. Preserve unrelated untracked files, including earlier reports and Supabase temp data. No new backend schema changes.

## 2026-11-26 — Compact lobby revision, local review

Latest lobby report: `reports/lobby-compact-2026-11-26/REPORT.md`. Supersedes the seven-group lobby above. Lobby is now 32×30, center island removed, eight side groups, 52 seats (two reserved by bar guests). Bar stools moved up to counter; bartender shakes/serves, two women socialize at bar, four visitors roam, three receptionists answer typed/suggested building questions. Physical directory removed, oversized brand wall added. Corner coffee and entrance metal detector/bag scanner added; guard approaches, performs brief pat-down/check, and returns on a clear route. Prior sprint/bins/room-template changes preserved.

114 tests pass; typecheck/build pass. Browser walkthrough verified the central route, reception, IT/HR Q&A, bartender/guests, security check, coffee, and map. Local preview remains http://127.0.0.1:5177/?preview-floor=G . No new commit/push/deployment. Protocol remains 8 locally, live 7. User should review before this update is deployed. Temporary desktop browser viewport reset; preview tab kept open.

## Released — December 1, 2026, 13:48 Manila (moved to Claude Code)

The ChatGPT/Codex workspace was deactivated; work continues in Claude Code. See `CLAUDE.md` for the working rules. Codex transcripts remain on the user's Mac under `~/.codex/sessions`.

- The November 26 hotel lobby + compact lobby revision (protocol 8) were backed up to branch `lobby-revision-2026-11-26`, then released on user approval.
- `main`: `339d62b` (code), followed by docs-only commits (`CLAUDE.md`, this note).
- Render: auto-deploy did not fire (it never has; all deploys are API/manual). Deploy `dep-dc75tubrjlhs738vu250` for `339d62b` triggered through the Render connector and reached `live` in about a minute. Health: `ok=true, protocol=8, accounts=true, voiceReady=true`.
- GitHub Pages: first run `46579237817` timed out waiting for protocol 8 (expected, nothing published). Run `46585492747` published successfully after the backend was live.
- Live check: public lobby preview rendered the compact lobby (chandelier, logo wall, three receptionists, clear walkway, security arch) with no console errors. Screenshot: `reports/lobby-compact-2026-11-26/live-release-2026-12-01.jpg`.
- Validation before release: 114 tests, typecheck and `/ooooffice/` production build passed. No database migration.
- Rollback: frontend and backend together to `732c2b8` / protocol 7.
- Still outstanding: real multi-person voice/privacy acceptance, long-session resource measurements, full room-by-room walkthrough.

## 2026-12-03 — IT floor fitment, lobby-standard elevator, NPC spacing (local review)

Branch `it-floor-fitment-2026-12-03`, pushed for backup; not merged or deployed. Read `reports/it-fitment-2026-12-03/REPORT.md`.

- IT floor rebuilt compact (~2,900 m² walkable vs 104 × 92 m before): rooms cut to contents, shared walls, outer rooms backed onto the facade, lift hall + two corridors + Commons as the only circulation. Lead beside manager; EAs share a wall. All room IDs and counts kept.
- Lobby elevator is the standard on all floors (`LIFT`, `liftCollider`, solid core wall, limestone apron). Social Media's lift stays recessed because its corridor is narrower than the car.
- NPCs repel each other (`NpcSystem.separate`); fixed-post staff hold position.
- Protocol 9 locally (live is 8). 121 tests, typecheck and build pass. Deploy backend first when approved.

### 2026-12-03 — Revision 2 on the same branch (local review)

Elevator surround now solid for players and NPCs on G/1/2/4; redesigned IT feature sign; workroom TVs replaced by big bulletin boards; cabinets and printers corner-flush facing the room; Commons behind glass with 3 m walkways to the offices; veranda moved to the east end as an open pass-through between corridors; floating Commons title, storage label and EA name boards removed; meeting room projection screen and rounded table. Checklist in `reports/it-fitment-2026-12-03/REPORT.md`. 126 tests, build and 50-client load test pass. Still not deployed (protocol 9 locally).

## 2026-12-04 — Games rework (local review)

Same branch `it-floor-fitment-2026-12-03`, pushed; not merged or deployed. Protocol stays 9 locally (snapshot shape changed: `games.pool` is now keyed by activity id; Connect Four state gained `first`, `last`, `line`).

- **Eight-ball** on both IT tables (new activity `it-pool-commons-2`, the north table), and the Social Media table: solo, 1v1 and 2v2 (A1, B1, A2, B2). Online eight-ball rules: open table after the break, first legal pot claims the group, ball in hand anywhere after a foul, only the 8 is called (tap a pocket), 45 s shot clock in 1v1/2v2, rematch alternates the break. Controls modelled on online 8-ball: drag to aim with guideline and ghost ball, fine-aim wheel, pull-down power bar, spin pad, drag the cue ball for ball in hand. Tables can be played from any side (within ~1.6 m of the rail). Cloth rolling resistance makes balls settle in a few seconds.
- **Bowling**: classic bowling-game controls (drag position, then tap to lock a swinging direction arrow, power meter, spin meter) and a behind-the-bowler lane camera that follows the ball.
- **Darts** (301): press and hold on the board to aim, drag to adjust, let go to throw; the aim drifts, settles after about a second, then tires. Each hit is named (T20, D16, Bull).
- **Connect Four**: hover preview, falling discs, winning line highlighted, first move alternates on rematch.
- **Chess**: 1 v 1 only (White joins first, colours swap on rematch, board flips for Black), last move/check/captures highlighted, promotion picker, move list, resign, named draws.
- The local preview still lets one person play every seat/side for testing.
- Validation: 143 tests, typecheck, `/ooooffice/` build, and the 50-client load test (90 s: 25 pool shots, 8 bowling rolls, all clients converged) pass.
- Not possible to check here: the darts reference page (GameSnacks `7btnrtrkuv1`) and the Poki/8ballpool pages did not load from this machine, so controls follow the published descriptions of those games.

## Released — December 4, 2026, 10:02 Manila (IT floor fitment + games, protocol 9)

Released on the user's approval after their local review ("All good").

- `main` fast-forwarded to `7fd9099` (branch `it-floor-fitment-2026-12-03`, 16 commits: IT floor fitment revisions 1–8 and the games rework).
- Render: auto-deploy did not fire again. Deploy `dep-dc91tc68bjmc73fkjqp0` for `7fd9099` triggered through the Render connector; live at 02:01:29 UTC. Health: `ok=true, protocol=9, accounts=true, voiceReady=true`.
- GitHub Pages: run `47248147626` waited for protocol 9, then built and published (02:02:16 UTC). The live bundle serves the new Pool, Bowling, Darts, Chess and Connect Four panels; the page loads with no console errors.
- Validation before release: 143 tests, typecheck, `/ooooffice/` build, 50-client load tests (building and games) passed. No database migration.
- Rollback: frontend and backend together to `8b80927` (code `339d62b`) / protocol 8, with the Pages check set back to 8.

## 2026-12-04 — Social Media floor fitment (local review)

Branch `sm-floor-fitment-2026-12-04` (from the released `main`), pushed for backup; not merged or deployed.

- Floor 3 now runs on the same floor system as IT: `shared/sm-plan.ts` (rooms, lift hall, two corridors), walls generated from the plan with shared walls, `floorStep` movement, `buildFloor` rendering. The old floor-3-only walls, renderer and movement code are gone; `canStand`/`groundHeight`/`roomAt` remain as thin wrappers. Room ids are unchanged; floor 3 hallway is now `3:hallway`.
- Layout: offices along the north facade (Pantry, Manager, SMM, Creator Support, Editors, Meeting), lift hall + Sleeping Quarters + Commons + Veranda in the middle, CDT, QA, Posters and Auditorium along the south facade. No gaps between or behind rooms (flood-fill test). Lift uses the lobby standard and lines up with the IT shaft; the floor label on the lift panel is gone; an SM feature sign matches IT's.
- Commons, Small Meeting Room and Auditorium duplicate IT (shared `arrangeCommons`/`arrangeMeeting`); the Commons has two playable pool tables (`pool-commons`, `pool-commons-2`).
- Pantry uses a new compact template layout (12.5 × 10); CDT/QA are 16 × 5 with desks on the back wall.
- Per-room fixes from the user's walkthrough: banners and "GOOD WORK, TOGETHER" art removed from the offices; whiteboards/bulletins/editing screen added on the requested walls; cabinets flush in corners facing in; plants and bins in corners; SMM bookshelf on the left wall; manager aquarium along the left wall; veranda gets six two-seat tables and two round group tables.
- Protocol 10 (floor 3 geometry changed); the Pages check expects 10. Release backend first.
- Review round 2: floor 3 keeps its original floor finishes (no per-room colours); 3 m walkways either side of the Commons; veranda glazed on every indoor side with one doorway from the walkway; auditorium door moved to its east end; the Commons seating group (both floors, shared layout) sits 2.5 m nearer the TV; wall lockers and benches outside the lift as on IT.
- Validation: 151 tests (new `tests/sm-fitment.test.ts`), typecheck and build pass.

## Released — December 4, 2026, 14:47 Manila (Social Media floor fitment, protocol 10)

Released on the user's approval ("Deploy it") after two local review rounds.

- `main` fast-forwarded to `796ef1d` (branch `sm-floor-fitment-2026-12-04`).
- Render: auto-deploy did not fire. Deploy `dep-dc963ijrjlhs73bc59ug` for `796ef1d` triggered through the Render connector; live at 06:47:28 UTC. Health: `ok=true, protocol=10, accounts=true`.
- GitHub Pages: run `47283939735` waited for protocol 10, then built and published (06:47:50 UTC). The live bundle serves the new floor 3 plan (second Commons pool table, walled veranda).
- Validation before release: 151 tests, typecheck and `/ooooffice/` build passed. No database migration.
- Rollback: frontend and backend together to `5751779` (code `7fd9099`) / protocol 9, with the Pages check set back to 9.

## 2026-12-04 — Administration & HR floor and elevator controls (local review)

Branch `hr-floor-2026-12-04` (from the released `main`), pushed for backup; not merged or deployed. Protocol 11 (Pages check expects 11).

- Elevator: doors open and close in 0.45 s (was 1 s) and stay open 3.5 s (was 5 s) (`DOOR_MS`, `HOLD_MS` in `shared/elevator.ts`). Keys inside the car: G 1 2 3 4 go to a floor, ↑ ↓ + Enter, O open, X close, E exit; the buttons show their keys.
- Every department floor now has the same lift hall (west-wall lift lined up in one shaft, lockers, benches, planters, feature sign); floor 4 (Sales) got the hall only and still says it is under preparation. The floor label on the lift panel is gone on all department floors (lobby keeps it).
- Floor 2 (`shared/hr-plan.ts`, `shared/hr-floor.ts`): one corridor from the lift hall with a row of rooms either side and the veranda at its end; no gaps or dead pockets (flood fill in `tests/hr-fitment.test.ts`); no Commons.
  - North: HR Manager, VP — RJ, VP — Ding Dong (three identical manager suites in the SM manager layout), HR Employees (the Posters room mirrored), Small Meeting Room (IT arrangement).
  - South: Security Room (CCTV wall, two monitoring desks, control panel, personnel lockers, locked M16 rack and weapons locker), Pantry (compact), Sleeping Quarters, Auditorium.
  - Veranda: the shared SM veranda layout (glass on the indoor sides, one doorway, guardrail on the edge).
- Shared helpers: `arrangeVeranda`, `arrangeLiftHall` in `shared/commons-layout.ts`; CCTV wall art now turns to face its room.
- Review round 1: feature sign on two lines (ADMINISTRATION / & HR); a receiving area in the lift hall's north corner (L of sofas, round coffee table, two armchairs); a second bank of lockers on the security-room wall; security room re-arranged (lockers on the left as you enter, rebuilt sloped control console, desks in the middle, guards' coffee station, no pinboard or clock over the CCTV wall); one default floor finish for all rooms (pantry and veranda as on the other floors); two new rooms: Recruitment (the QA layout, mirrored) beside HR Employees, and Custodians (key board, storage bins, cleaning shelves, janitor cart, rest corner) beside Security. The corridor and north row now run to x 44.5 with the veranda after it.
- Validation: 157 tests, typecheck and build pass.

## Released — December 4, 2026, 15:29 Manila (Administration & HR floor, protocol 11)

Released on the user's approval ("Deploy it") after one review round.

- `main` fast-forwarded to `63f347f` (branch `hr-floor-2026-12-04`).
- Render: auto-deploy did not fire. Deploy `dep-dc96n4eq1p3s73cm4730` for `63f347f` triggered through the Render connector; live at 07:29:09 UTC. Health: `ok=true, protocol=11, accounts=true`.
- GitHub Pages: run `47289431743` waited for protocol 11, then built and published (07:29:30 UTC). The live bundle serves the floor 2 rooms.
- Validation before release: 158 tests, typecheck and `/ooooffice/` build passed. No database migration.
- Rollback: frontend and backend together to `802f973` (code `796ef1d`) / protocol 10, with the Pages check set back to 10.
- Next: Admin & HR NPCs (user said they will come back to it).

## 2026-12-04 — Chatting & Sales floor (local review)

Branch `sales-floor-2026-12-04` (from the released `main`), pushed for backup; not merged or deployed. Protocol 12 (Pages check expects 12).

- Floor 4 (`shared/sales-plan.ts`, `shared/sales-floor.ts`), the largest floor: standard lift hall, one corridor. North: the Commons (IT arrangement, own game boards in `engine.salesGames`) in the north-west, a 3 m walkway, then the open-plan Production Floor (74 x 39, three entrances). South: QA (27.5 x 30), Department Manager (standard suite turned to face its north door), Small Meeting Room, compact Pantry, Sleeping Quarters, Auditorium, and the veranda in the south-east corner, diagonally opposite the Commons.
- Production Floor: two banks of seven rows either side of a 4 m central aisle; each row is 20 + 20 dual-monitor call desks back to back (560), with a team lead desk at the outer end of every row, the lead seated facing down the row (14).
- QA: five rows of 10 + 10 back to back (100), four monitors per desk; bulletin left, whiteboard right, cabinet and plant front-right, as on the SM QA room.
- Performance: open-plan desks and their chairs are drawn as instances of one merged template each (about 3 ms per frame for the whole floor); collision checks use a 4 m grid index (`solidGrid` in `shared/building.ts`), which also makes the fitment flood fills fast.
- Validation: 164 tests (new `tests/sales-fitment.test.ts`), typecheck and build pass.

### Review round 1 (same branch, still protocol 12)

- Floor redrawn at the new sizes (one 4 m corridor, x -26 to 155). North: Commons (96 x 18, three 30 m sections, each the IT arrangement), 3 m walkway, Production Floor (68 x 54), Small Meeting Room (12 seats). South: Locker Room (behind the lift hall, as long as QA), QA (29 x 28), Department Manager (unchanged), Pantry (26 x 25, 5x), Sleeping Quarters (31 x 34, 100 beds), Auditorium (52 x 27, 350 seats), Veranda (34 x 26, 24 tables) in the south-east corner.
- Production: rows run away from the entrances (north-south), 26 rows of 10 + 10 (520) in two bands with a 3 m cross aisle and a 4 m aisle along the entrance wall. Team lead at the far end of each row: bar-height desk joined to the row, in the cubicle colours, bar stool (seat y 0.32) facing down the row. Monitors are the SM editors' size (0.85 m).
- QA: five rows of 10 + 10 running away from the door, 2 x 2 editor-size monitors on a pole, 5 m clear inside the door, bookshelves, filing cabinets and plants added.
- Commons: 6 pool tables, 3 bowling lanes, 3 darts, 3 chess, 3 Connect Four, 3 TV lounges; the bookshelf sits on the back wall near the dart board. Game state is now keyed by activity id for every game (`games.chess[id]`, `games.connect4[id]`, `games.bowling[id]`), each bowling lane has its own physics, and `newGames(floor)` holds only that floor's boards.
- Auditoriums on every floor use `auditoriumSpec`/`auditoriumHeight` (`shared/department-interiors.ts`): tiers run wall to wall and the last one to the back wall, so there is no side walkway or drop behind the seats. Standard rooms keep their seats; large rooms get three blocks, two ramps and 0.15 m steps.
- Floor 4 room walls copy the IT offices (solid lower 60 %, glass band above); the locker room's walls stay solid. Pantry counters and fridges can be turned to face the room.
- Validation: 167 tests, typecheck pass.

### Review round 2: compact grid layout (same branch, still protocol 12)

- Rooms, interiors and door sides unchanged; only their positions moved. The floor is now 123 x 120 instead of one 181 m corridor.
- Streets (`SALES_STREETS` in `shared/sales-plan.ts`): a west street beside the lift hall, north and south streets across the floor, a centre and an east street joining them (loops), and the hall street running straight from the lift to the Production Floor's west entrance. Leftover space is open floor joined to the streets.
- North band: Small Meeting Room, 5 m walkway, Commons (north-east corner). Middle: QA, Pantry and manager in the west block, Production Floor in the middle, now with entrances on all four sides (three front, three back, two per side wall). South band: veranda (south-west corner, diagonally opposite the Commons), Sleeping Quarters, Auditorium.
- Walking distance from the lift to each room's entrance (test-enforced): lockers 8.5 m, pantry 19.5, manager 37, auditorium 97.5, sleeping 76, veranda 43.5, meeting 41.5, Production 44.5, QA 50.5, Commons 55.5.
- Validation: 168 tests, typecheck pass.
- QA and the pantry are now walk-through rooms (walled, no door) with one open entrance in the middle of each wall, onto the street on that side. In the pantry the back counters moved 0.8 m apart, one side counter and one fridge and one water dispenser moved, to clear the entrances.
- The floor 4 auditorium has a second door at the other end of its front wall (`extraDoors` on `OfficeRoom`, `doorPositions`/`doorRects` in `shared/world.ts`). Both doors share one door state: they open and close together, and walls, movement, NPCs, the camera and the door prompt all handle every door.
- Floor 4 staff (`shared/npcs.ts`, variants 20-22): Ronnie (security guard), Ate Lorna (custodian) and Paolo (musician), new people so no character appears twice. Same behaviour as the other floors (guard phrases, sweeping, guitar breaks; never in the veranda or manager's office, musician never plays in a sleeping room). They stay on floor 4 (only floors 1 and 3 swap staff) and pick wander targets within 30 m on the big floor so path searches stay cheap. The seated bar guests are now identified by variant 18/19 explicitly.

## 2026-12-07 — Release: Chatting & Sales floor (protocol 12)

- Released `sales-floor-2026-12-04` (fast-forwarded to `main`, floor 4 code at `096d7f7`). Backend: Render deploy `dep-dcau9cl9el5s73ap6qp0`, `/health` reports protocol 12. Frontend: published by the Pages workflow on this commit.
- Incident: the repository was made private on 2026-12-05. Render could not fetch it (GitHub 404) and GitHub Pages switched itself off (free plan). The repo was made public again and Pages re-enabled (Source: GitHub Actions) on 2026-12-07. If the repo ever goes private again, both break the same way.
- Next: the user plans to buy a domain. Moving to it needs the Pages custom domain and DNS, a build with base `/`, the new origin in Render's `FRONTEND_ORIGINS`, and the Supabase auth redirect URLs. Admin & HR NPCs are still to come.

## 2026-12-07 — Graphics and performance pass (local review)

Branch `graphics-2026-12-07` (from the released `main`). No protocol change (client rendering and server path search only).

- Pool: balls are painted like real ones (equirectangular skin: colour, stripe band, a number on each side) and roll as they move (rotation of |d|/r about the axis at right angles to the move). New or re-racked balls snap into place number up.
- Lighting: softer fill (hemispheric 0.74) plus a warm key light (0.5) that casts furniture shadows. The shadow map (2048, PCF) is drawn once per floor (`REFRESHRATE_RENDER_ONCE`) from static geometry inside the floor bounds only; off in Low quality and in the lift car. Slightly more contrast (image processing 1.12). Monitor screens glow softly.
- Draw calls: plain coloured parts share one vertex-colour material (`OfficeArt.paint`), merged per 24 m cell; ceilings and ceiling lights keep their own material (`overhead`) so they cast no shadow. Characters merge their parts per joint (`compactRig`). Scene picking is off (nothing uses it).
- Measured at 1280 x 800 (scene.render() CPU time, draw calls), before → after: Lobby 3.0 ms / 514 → 0.9 ms / 241; IT 3.3 / 613 → 1.0 / 351; Admin & HR 1.2 / 158 → 0.4 / 70; Social Media 1.9 / 259 → 0.3 / 85; Chatting & Sales 3.8 / 221 → 2.1 / 131.
- Server: NPC A* uses a binary heap and caches walkability per search: 2.1 → 0.5 ms (IT), 4.2 → 0.9 ms (SM), 19 → 2 ms (Chatting & Sales) per search, same paths found.
- Dev only: `window.officeScene` / `window.poolScene` handles and `renderMs`/`drawCalls` in the canvas `data-render-metrics`.
- Validation: 170 tests, typecheck and build pass; visual check in the preview (forced renders, the app window was closed).

## 2026-12-07 — Release: graphics and performance pass (protocol 12, unchanged)

- Released `graphics-2026-12-07` (fast-forwarded to `main` at `58abcb7`). Backend: Render deploy `dep-dcb3q5ojo6nc73daimu0` (live, NPC path search). Frontend: Pages workflow succeeded; live bundle checked (shared vertex-colour material, rolling pool-ball skins in `PoolPanel-*.js`).
- Rollback: `85337c4` (code `096d7f7`), same protocol, so frontend and backend can roll back independently if needed.

## 2026-12-08 — Administration & HR staff (local review)

Branch `hr-npcs-2026-12-08` (from the released `main`). Protocol 13 (Pages check expects 13).

- `shared/staff.ts`: who works where and when. Office hours 9:00–18:00 Manila: 15-minute break around 10:30 (pantry), lunch around 13:00 (pantry), 15-minute break around 15:30 (veranda); each person staggered by a few minutes. Titles show on name badges.
- Office staff (profile `office`): Daisy (HR Manager), RJ and Ding Dong (VPs), Adrian, Marie and Dee (HR), Larz, Edward and Cheska (Recruitment). They work seated at their own desks (typing, reading, phone, look), arrive and leave by the lift one at a time, and are off the floor (and out of snapshots) outside their hours. With nobody on the floor they simply are where the schedule says.
- Guards (Chester, Jay-R, Raymond) are based in the security room: spells at the monitoring desks or the coffee station between patrols of IT and Social Media. Custodians (Ate Neko, Ate Minda, Joms, and Lai, new) are based in the custodians' room between cleaning rounds of IT, Social Media and Admin & HR. Joms is now a custodian and keeps his guitar breaks. Ronnie, Ate Lorna and Paolo stay on floor 4.
- Looks: hairstyles, beard, glasses, skirt, leg tattoos from the avatar options; plus per-person height and girth, Marie's pregnancy bump and Ding Dong's left-arm sleeve tattoo (`StaffBody`, applied in `src/render/npc.ts`).
- NPC movement fixes that help every floor: route steps can no longer cut through thin walls (midpoint check), routes steer round seated people, stalled routes are re-planned after 6 s, an NPC can always walk out of an overlap, and standing up from a sofa or armchair steps clear of it.
- Preview: `&preview-time=HH:MM` sets the office clock (it then runs on in real time).
- Validation: 176 tests (new `tests/hr-staff.test.ts`), typecheck pass; checked in the preview at 10:00.
- Names: Dee, Larz and Cheska (not D, Lars, Jessica). Talking: press E next to any member of staff ("Talk to …", ahead of nearby chairs): they say their next line from `LINES` / `ROLE_LINES` in `shared/staff.ts` (rotating; `{greeting}` follows the Manila time of day) in a bubble everyone nearby sees, and their badge shows. Server action `npc:talk` (2.6 m, 0.9 s rate limit).

## 2026-12-08 — Release: Administration & HR staff (protocol 13)

- Released `hr-npcs-2026-12-08` (fast-forwarded to `main` at `da58b93`). Backend: Render deploy `dep-dcbj0ugn74is7393gl20`, `/health` reports protocol 13. Frontend: Pages workflow succeeded; live bundle checked (staff names, `npc:talk`, protocol 13).
- Rollback: `6af0b7c` (code `58abcb7`) / protocol 12 — roll frontend and backend back together.

## 2026-12-08 — Moving to ooooffice.org

- Domain `ooooffice.org` (Cloudflare Registrar, the user's personal Cloudflare account). Website stays on GitHub Pages with a custom domain; Cloudflare only does DNS.
- The build now uses relative asset paths (`BASE_PATH: ./` in the Pages workflow) so the same build works at `/` and `/ooooffice/`; the Google sign-in return address is worked out from the page (`siteHome()` in `src/App.tsx`).
- Render `FRONTEND_ORIGINS` = `https://ooooffice.org,https://www.ooooffice.org,https://delacruzmike.github.io` (deploy `dep-dcbqd5uq1p3s73bhr7o0`).
- Still to do by the user: Cloudflare DNS records for GitHub Pages (DNS only), GitHub Settings → Pages → Custom domain `ooooffice.org` + Enforce HTTPS, Supabase Auth → URL Configuration (Site URL and redirect URLs).
- 2026-12-08: ooooffice.org is live on GitHub Pages (Cloudflare DNS: four A records to 185.199.108–111.153 and `www` CNAME to delacruzmike.github.io, all DNS only; Let's Encrypt certificate issued). The github.io address forwards to ooooffice.org. Pending on the user: tick Enforce HTTPS, and Supabase Auth URL configuration for Google sign-in on the new address.

## 2026-12-08 — Smoother live play (local review)

Branch `smooth-2026-12-08`. No protocol change.

- "Your look" preview: it rebuilt the character every frame (it compared the outfit with a differently shaped string); now it rebuilds only when the outfit changes.
- Your own movement: the client keeps its prediction through normal network delay (the server in Oregon is ~0.2–0.3 s round trip from Manila) and only snaps to the server when they disagree by 2.5 m or more; after you stop for 0.7 s it settles onto the server position. Before, any gap over 0.75 m snapped you back, which happened constantly when walking or sprinting.
- Other people and staff glide over the whole 100 ms between server updates (follow rate 8/s instead of 18/s).
- Server: movement input counts as current for 600 ms (was 300 ms), so a network hiccup doesn't stop you.
- Start-up: the page starts waking the server as soon as it opens, and `.github/workflows/keep-warm.yml` pings `/health` every 5 minutes so the free Render instance doesn't sleep (works once on `main`).
- Measured: Render shows the server using ~0.01–0.04 of its 0.15 CPU while playing, 110 MB of 512 MB; local frames stay under 25 ms. Floor builds when arriving by lift: 0.1–0.3 s, 0.74 s for floor 4 on a fast Mac.

## 2026-12-08 — Release: smoother live play (protocol 13, unchanged)

- Released `smooth-2026-12-08` (fast-forwarded to `main` at `e6a6a89`). Backend: Render deploy `dep-dcbqumbrjlhs73cedmm0`, `/health` reports protocol 13. Frontend: Pages workflow succeeded; live bundle on ooooffice.org checked (shows "Opening the office…", no free-server message).
- Keep-awake: `.github/workflows/keep-warm.yml` is active on `main`; GitHub starts new schedules late (its first run can take up to an hour), and it pauses schedules in a public repo after 60 days without commits. Keeping the free instance up all month uses ~744 of the workspace's 750 free instance hours.
- Rollback: `efdd74e` (same protocol): roll frontend and backend back together.

## 2026-12-08 — Quality, stress and security pass (local review)

Branch `qa-2026-12-08`. **Protocol 14** (update format changed; backend first, then Pages). Full write-up: `reports/qa-2026-12-08/REPORT.md`.

- Fixed: talking to staff and resigning at chess disconnected you on the live server (unregistered messages). Actions now come from `PLAYER_ACTIONS`; `tests/messages.test.ts` guards it.
- Server CPU at 50 people roughly halved (one snapshot per audience, serialised once); data per person ~6× less (staff and games sent as deltas, no games on floors without games).
- Sign-in re-check every 60 s and tolerant of Supabase outages (`AccessDenied` only for definite refusals); owner row no longer re-written every check.
- Dropped connections: 20 s hold on the server, automatic reconnect in the app; closing the tab leaves at once.
- Rate limits (per address: API 300/10 s, joining 100/10 s; full snapshots 1 per 2 s per person), junk/expired tokens refused without calling Supabase, `ws` 8.23.1.
- New `npm run stresstest` (`scripts/stress-test.ts`). Results: 99% of updates within 107 ms, 3.5–4 KB/s per person, server 0.11–0.15 of a core, no memory growth over 5 minutes; staff day simulation clean; no client leak across floor changes.
- Validation: 183 tests, typecheck, build, `loadtest:building`, `stresstest` (90 s and 300 s).
- 2026-12-10: Content-Security-Policy added to production builds (`src/security-policy.ts`); production build checked locally with no violations. 184 tests.

## 2026-12-10 — Release: quality, stress and security pass (protocol 14)

- Released `qa-2026-12-08` (fast-forwarded to `main` at `84b82e5`). Backend: Render deploy `dep-dcd0m61ksfps73bdvmm0`, `/health` reports protocol 14. Frontend: Pages workflow succeeded; live ooooffice.org checked: Content-Security-Policy present, no violations on load, sign-in hands off to Google with `redirect_to=https://ooooffice.org/`, bundle has `npc:talk` and the reconnect code. Voice under the policy still to be confirmed by a signed-in person.
- Keep-awake finding: GitHub ran the 5-minute `keep-warm.yml` schedule only 3 times in ~36 hours (it throttles schedules), so the free server still sleeps. A free alternative is a Cloudflare Worker cron trigger on the user's personal Cloudflare account. The user stays on Render's free plan (decided 2026-12-10).
- Rollback: `dfe614b` / protocol 13: roll frontend and backend back together.

## 2026-12-26 — Phone version (local review)

Branch `phone-2026-12-26`, not deployed. Protocol stays 14; the server changed (`lastPlaces` in `OfficeRoom`), so deploy Render too. Full write-up: `reports/phone-2026-12-26/REPORT.md`.

- New: `src/phone.css`, `src/device.ts`, `src/sharpness.ts`, `public/manifest.webmanifest`, `public/icons`, `tests/phone.test.ts`.
- Fixed on every device: rejoining after a dead connection could hang (`OfficeConnection.disconnect`); the administration tick boxes for floor access and floor manager shared a label.
- Phones are landscape only (`src/TurnPhone.tsx`, `useHeldUpright`, `goSideways`).
- Validation: 188 tests, typecheck, build, `loadtest:building`. Not tried on a real phone yet.
- Rollback: `b9e8fa9` / protocol 14.

## 2026-12-26 — Open lobby and company picker (local review)

Branch `company-picker-2026-12-26` (on top of `phone-2026-12-26`), not deployed. Protocol stays 14; the server changed (`/api/session` takes `company`, the lift refuses unapproved people), so deploy Render first, then Pages. Pages from before this change still join while there is only one company.

- "Join shared lobby" is now "Log in to your company": picker with the company logo, then "Continue with Google"; someone already signed in confirms with "Enter the office" or uses another account.
- Without a login people get the lobby only (before: their own copy of the whole building).
- Validation: 192 tests, typecheck, build, a join and leave on a local test server. Not tried: the real trip through Google sign-in and back (needs the live site).

## 2026-12-26 — Task dashboard, controls in Settings (local review)

Branch `task-board-2026-12-26` (on top of `company-picker-2026-12-26`), not deployed. **Protocol 15** (new `tasks` message). Release order: apply the task board migration in Supabase, then Render, then Pages.

- Task dashboard for the SMMs and their operations manager, modelled on the team's task sheet (see CLAUDE.md, "Task dashboard"). The sheet itself was only read, and nothing from it is in this repository.
- The controls legend beside the map is gone; the controls are at the top of Settings (keys on a computer, thumbs on a phone).
- Validation: 203 tests, typecheck, build; two people on a local test server (hand out, arrives at once, finished, verified; ordinary members and signed-out people refused). Not tried: the database script and the real Supabase storage.

## 2026-12-26 — Release: phones, open lobby and company login, task dashboard, softer block people (protocol 15)

- Released `softer-characters-2026-12-26`, which contains `phone-2026-12-26`, `company-picker-2026-12-26` and `task-board-2026-12-26` (fast-forwarded to `main` at `9321c73`). 203 tests, typecheck and build passed.
- Database first: migration `task_board` applied to the live Supabase project (recorded there as version 20261226022126; the file is `supabase/migrations/20261226190000_task_board.sql`). Checked: insert, update and log as `service_role` in a rolled-back transaction; row-level security on; no access for `anon` or `authenticated`; both tables empty.
- Backend: Render deploy `dep-dcni9ijtqb8s73d68er0`, `/health` reports protocol 15. Joining without a valid login is refused.
- Frontend: Pages workflow run 51883332031 succeeded. Live ooooffice.org checked as a visitor at computer and phone size: lobby, company picker, wardrobe, no console errors, no task dashboard for visitors.
- Not checked: a real Google sign-in through the company picker, the dashboard with real people, voice, a real phone.
- Seen, not new: a visitor starts so close to the entrance that the camera sits inside their own faded body until they walk forward.
- Rollback: `b9e8fa9` / protocol 14, frontend and backend together. The two task tables can stay; the old version ignores them.

## 2026-12-26 — Release: lobby start spot moved in from the entrance

Branch `entrance-2026-12-26`, from the released `main` (`c8f4448`). People start at z 8.4 instead of 13.8, past the security gate, so the camera has its full 3.5 m behind them instead of sitting inside their faded body. A new test keeps that space clear. Protocol stays 15: old and new versions work together, because the server decides where signed-in people start. Release needs Render (signed-in people) and Pages (visitors). 204 tests.

Released: `main` at `64db29d`, Render deploy `dep-dcnii0nb9u1s73c9rk30`, Pages run 51885281144. Live ooooffice.org checked as a visitor: full character in view, no console errors. Rollback: `c8f4448` (same protocol).

## 2026-12-26 — Android app and what Google Play asks for (local review)

Branch `play-store-2026-12-26`, not deployed. **Protocol 16** (chat lines carry the writer's account id). Release order: apply `supabase/migrations/20261226230000_accounts_and_reports.sql`, then Render, then Pages. `support@ooooffice.org` has to work first, because the written pages name it.

- Android app in `android/`, built and tried on a simulated phone by GitHub; see CLAUDE.md, "Android app and Google Play". Nothing has been uploaded to Google Play.
- In the office: delete my account, report a person or message, hide a person, terms accepted when going in. Pages: privacy policy, terms and community rules, account deletion.
- Store texts, pictures and form answers: `docs/play-store/`.
- Found by the simulated phone (a Pixel, 914 wide sideways) and fixed: such a screen could get the computer layout, with the map over the welcome card and no thumb controls. Any short sideways screen now gets the phone layout.
- Validation: 212 tests, typecheck, build. The database script ran on an empty PostgreSQL on GitHub (applied twice, person fully removed, browsers refused), not on the live database. Two people on a local test server: report a message and a person, hide, administrator's list, delete account. A bundle signed with a key from `make-upload-key.sh` verifies.
- The simulated phone cannot show 3D on its screen (a plain red test square stays invisible too); read straight from the page, the lobby is drawn completely and without errors.
- Not tried: a real phone, Google sign-in and the microphone inside the app, deleting a real account.

## 2026-12-26 — The app without a store (local review)

Same branch, `play-store-2026-12-26`; it replaces the Google Play plan above (user: "completely free for now"). Protocol 16, same release order.

- ooooffice.org/app: one link for Android, iPhone and computers. Installation file for Android on the website itself, signed with the user's own key (`android/make-signing-key.sh`, two GitHub secrets).
- Updates pop up in the office and lead back to the same place. The app file gets its own message when it is outdated.
- `pages.yml` has a new first job, `app`. It has never run: it only runs on `main`. The scripts it uses are run by `android.yml` on every change.
- Validation: 215 tests, typecheck, build. The pop-up in a finished build (new website, new app file, Later, Update now) and in the shared office on a local test server (back on the same floor and room). The page with five kinds of browser.
- Not tried: installing on a real Android phone or iPhone, Google sign-in inside the installed app.

## 2026-12-26 — RELEASED: the free app, accounts and reports

- Live: `main` `dd3b172`, protocol 16. Migration `accounts_and_reports` applied first (tried with a made-up person in a transaction that undid itself), then Render `dep-dcnqk7ec6qcc73e79e7g`, then Pages run 51943591250 (its new `app` job worked the first time).
- Checked live: https://ooooffice.org/app, `ooooffice.apk` (app version 1, 212 KB, signed with the owner's key), `assetlinks.json` matches that key, `version.json`, privacy/terms/delete pages, lobby without console errors, server refuses account deletion without a login.
- The two GitHub secrets are in place. The key is in the owner's home folder, not in this repository.
- Not checked: installing on a real phone, Google sign-in inside the installed app, whether mail to support@ooooffice.org arrives (Cloudflare's mail records are live).
- Every push to `main` makes a new build, so everybody in the office gets the update message, also for notes only. Keep notes on a branch until the next real release (this entry too).
- Roll back to `3f31c20` (protocol 15), website and server together; the new table and function can stay.

## 2026-12-29 — RELEASED: admin console, game-like settings, more companies

- Live: `main` `994b76b`, protocol 17. Everything that was waiting went out together: smooth stopping, lift panel and jumping while moving on phones; admin console with pop-ups, four departments and roles per department, no reports; settings like a game's; an own office per company, the page Companies and the showroom.
- Order: migrations `company_admin` and `more_companies` (tried first with made-up people in a transaction that failed on purpose, so nothing was kept), `APP_OWNER_EMAIL` on Render (two accounts), push to `main`, Render `dep-dcpem9btqb8s73ak0o10`, Pages run 52404904712.
- Checked live, without a login: `/health` 17 with accounts and voice ready, `/companies`, every closed route answers 401 and opening an office from a browser 403, lobby and company picker, showroom with its console, app page and `ooooffice.apk`, no console or server errors. The people in the database kept their access: administrators became social media managers for the whole company, Posters a role in Social Media / Marketing.
- Tests: 246; stress test with 50 people passed (longest gap 145 ms and 174 ms in two runs).
- Not checked: anything behind a real Google login (admin console, page Companies, saving links and room settings), voice between two people, real phones, a real second company.
- Roll back to `dd3b172` (protocol 16), website and server together; the new table, columns and functions can stay, the older server ignores them.

## 2026-12-29 — RELEASED: tasks as in the team's own sheet, walking without the shake

- Live: `main` `e80aca6`, protocol 18. Tasks go down the pyramid inside one's own department only; shifts, recurring tasks, covers, handoffs, history, returning a finished task; "Bring in tasks" (one file, owners only); roles of Sales / Chatting, Admin / HR and IT; no more up-and-down shake while walking, running and on stairs.
- Order: migration `task_sheet` (then tried with made-up people in a transaction that failed on purpose, so nothing was kept; new tasks therefore start a little after 10001), push to `main`, Render `dep-dcpltt6i0phs738017p0`, Pages run 52471717310. The database connector asks the user to confirm a migration and gives up after ten minutes: nothing has happened then, send it again.
- Accounts, at the user's request: the owners now belong to Social Media / Marketing (before: a department that does not exist), and the IT manager is head of IT / Engineering.
- Checked live, without a login: `/health` 18 with accounts and voice ready, all task routes answer 401, showroom with its task dashboard, app page and `ooooffice.apk`, no console or server errors.
- Tests: 262.
- The user brought in the team's real file on 2026-12-30, 08:34 Manila, with their own login. Compared with the file: 4,001 tasks, 8,564 history events, 52 recurring tasks, 4 weeks and 13 covers, all there; numbers, titles, owners and occurrences are identical. Work done in the sheet between reading it and bringing it in is not in the file, and bringing it in again does not update tasks that are already there.
- Not checked yet: the first recurring tasks dealt out on the live board, voice between two people, real phones.
- Roll back to `994b76b` (protocol 17), website and server together; the new columns and tables can stay, the older server ignores them.

## 2026-12-30 — RELEASED: schedules, who is in, tasks on top of the dashboard

- Live: `main` `b1a3f37`, protocol 19. The window Schedule (Who is in, Schedules, CSV); recurring tasks go to whoever is on the schedule, for the whole shift at once, per role and from a first day on; T opens the task dashboard, the form for a new task drops down from New.
- Order: migration `schedules` (the first confirmation box ran out after ten minutes, the second one was confirmed), push to `main`, Render `dep-dcq61qbrjlhs73f8s3sg`, Pages run 52656360743.
- The office is on its own from December 30, 9 PM Manila, no longer in step with the sheet. Before that, at the user's request, 28 unfinished tasks were cancelled. The four weeks became schedules by the migration; two temporary schedules until January 2, 2027 were entered by SQL. The 26 morning tasks were off until the release and are on again with December 31 as their first day.
- Checked live: `/health` 19 with accounts and voice ready, `/api/schedule` and the task routes answer 401 without a login, app page and `ooooffice.apk`, showroom with the new dashboard, T with a real key press and the window Schedule, no page or server errors, table `schedules` closed to browsers. No open tasks and none made too early. The shift logic, run on the live schedules, gives the expected people through January 5.
- Tests: 271.
- Not checked yet: anything behind a real login (setting a schedule, who is in), the first recurring tasks dealt out on the live board (tonight, 9 PM), voice between two people, real phones.
- Roll back to `e80aca6` (protocol 18), website and server together. The older server reads `task_rota`, which is still there, and ignores the new table and columns; it does not know a first day, so before 9 AM on December 31 it would deal the morning tasks right away.

## 2026-12-30 — RELEASED: joining with an ad blocker

- Live: website `main` `a22447a`, Pages run 52775129188, 10:58 PM Manila. The server stays on `b1a3f37` (protocol 19 on both). Checked live: the new website calls `/companies` and never `/health`, no page errors. Roll back to `b1a3f37`, website only.

- The first team member to log in on the evening of December 30 was told "The office could not be reached", although Google sign-in worked. Cause: the ad-block list EasyPrivacy has the rule `||onrender.com/health`, and that was the first address the website called when joining. All other addresses of ours were checked against EasyPrivacy and EasyList of the same day: not blocked.
- The website now wakes the server through `/companies` and goes on even when that call is stopped; the version is still checked when joining. The error text mentions ad blockers. Website only: protocol 19 stays, Render is not touched, nobody is thrown out.
- Tried with a local office and `/health` blocked: the released website shows the same message, the new one gets in. An outdated page is still told to reload. 272 tests, types and build pass.
- The night's 26 recurring tasks were dealt out on the live board at 9:03 PM, 13 for each of the two people on the shift.
