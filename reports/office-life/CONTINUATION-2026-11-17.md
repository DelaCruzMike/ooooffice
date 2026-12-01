# Ooooffice continuation — November 17, 2026 (Manila)

Local branch: `continuation/2026-11-17-voice-badges` (uncommitted). This is a local maintenance and verification pass. No source was pushed and no deployment, credentials, database schema, or production settings were changed. Protocol remains 6.

## Baseline and provenance

- Read HANDOFF.md, REPORT.md, DEPLOYMENT.md, package.json, the Pages workflow, and the original attached feature brief. No applicable AGENTS.md was found in the project or checked ancestor directories.
- The existing project had no `.git`. Cloned the remote separately into `/tmp/ooooffice-remote-review`, compared all 68 tracked files by Git blob SHA, and found zero changed or missing files before editing.
- Remote main is still `6466c1b92044e8a850a7aa57bd15fa542d4ed443`. Restored Git metadata only, including the index, to the original project. Existing files and untracked HANDOFF.md, reports, previous load-test report, and Supabase temporary directory were preserved.
- Baseline: 75 tests passed; TypeScript passed; `/ooooffice/` production build passed. The first sandboxed build failed because Vite could not write its temporary config cache outside the workspace; the authorized build rerun passed.
- Baseline generated JS/CSS filenames matched the asset references in the current public Pages HTML. This is build/HTTP evidence, not a fresh visual browser check.

## Current production state, read-only checks

- Render workspace `tea-dbn4v32fngtc73b3csk0` was verified through the workspace list. Latest deployment `dep-dbnq2v3l550s73fsr49g` is `live` at the same commit; no newer deployment appeared in the returned recent deployment list.
- Backend health HTTP 200: `{"ok":true,"protocol":6,"accounts":true,"voice":true,"voiceReady":true,"loadTesting":false}`.
- Frontend HTML HTTP 200: https://delacruzmike.github.io/ooooffice/.
- Latest Pages workflow remains run `42419055883`, completed successfully for the same commit: https://github.com/DelaCruzMike/ooooffice/actions/runs/42419055883.
- Evidence: `continuation-2026-11-17/deployment.json`. Historical deployment approvals were not reused to publish these changes.

## Implemented locally

1. Staff ID inspection now uses the authoritative NPC floor and role through a shared `npcDepartment` function. Jay-R on IT reads `Security · IT Department`; Joms reads `IT · Music · IT Department`. Rendered NPC departments and inspection text share the same mapping. Reception and ambient visitors are no longer classified as custodians in that mapping.
2. Microphone processing now applies the configured input gain or closed activation gate **before** connecting the audio graph. Previously the GainNode default of 1 remained until the first 25 ms polling callback, bypassing zero input gain or a closed gate at startup/restart. Track creation and AudioContext preparation before processor attachment remain intact.
3. Added regression coverage for all staff roles and a scheduled floor change; initial gate closure; zero input gain; speech opening the gate; live gain changes; device restart cleanup; retired timer cancellation; processed-track disposal. Audio tests use mocked Web Audio nodes and timers, not physical microphones or LiveKit.

Source/test files changed:

- `shared/npcs.ts`
- `src/App.tsx`
- `src/render/npc.ts`
- `src/audio-settings.ts`
- `tests/office-life.test.ts`
- `tests/audio-settings.test.ts` (new)

## Validation and measurements

- The three new audio tests failed against the original processor, then passed after the fix. Logs: `audio-regression-before.txt`, `audio-regression-after.txt` in the evidence directory.
- Final full suite: 79 tests passed, including the strengthened retired-timer assertion; targeted audio tests also passed.
- Final TypeScript and production build: passed; existing large lazy physics bundle warning remains. Build uses `/ooooffice/` base and a separate `/tmp` output directory.
- `git diff --check`: passed.
- Load test: see the measured results below. This is an isolated 50-client localhost test with production database and LiveKit services disabled. Existing report files were not overwritten. Local builds/tests overlapped part of this run, so this is not a controlled performance comparison.

- 50 connected clients for 180 seconds: passed; 0 disconnects.
- 17 door cycles; five passengers admitted, sixth rejected; synchronized arrival confirmed.
- Mean server tick: 2.46 ms; maximum: 50.99 ms.
- Traffic: approximately 11,047 bytes/client/second.
- End-of-run RSS: 223.42 MiB; heap used: 50.86 MiB. These are endpoint measurements, not retained-memory growth.
- Raw evidence: `continuation-2026-11-17/loadtest.json` and `loadtest.txt`.

The three-minute test extends the previous 60-second sample, but is still not a long-duration soak, a browser FPS benchmark, or a GPU/audio/listener leak study.

## Original brief audit: implemented, missing, and unverified

| Area | Evidence and status |
| --- | --- |
| IT rooms, desks, beds | Shared registry has twelve locations, two separate 14-cubicle rooms, six bed interactions, new pantry/common/sleeping/veranda areas. Existing navigation/rest/count tests pass. Furniture clearances need a visual walkthrough. |
| Pantry and common/sleeping rooms | Reused countertop/appliance, water, fridge, dining, sofa, bed, divider, locker and lamp builders exist. Dedicated coffee-machine models and charging-station props are absent from the inspected configuration/builders. These are decorative omissions, not test failures. |
| Storage and private-office detail | Shelf contents are largely labeled generic bins; private offices reuse shared bookshelf/plant/table/art details. The brief's individually modeled hardware, tools, certificates, coffee makers and varied accessories are not all represented. The original report should not be read as item-by-item completion. |
| Glass, city, veranda | Glass/collision, procedural skyline, four animated vehicles and five street pedestrians are implemented. Veranda boundary tests pass. The historical claim that the IT ceiling ends before the balcony does not match `buildFloor`, which creates a ceiling across the full floor bounds; inspect this visually before changing geometry. |
| NPC identities and routines | Unique identities, off-screen schedules, restricted-room routes, guitar/shout states and shared black-hat material exist. Tests pass for identity and route constraints; pose clipping, hand alignment, bubbles and cat interactions remain unverified visually. The brief's test-list sentence requesting duplicates conflicts with its explicit no-duplicates requirement; preserve unique identities. |
| Chat and elevator | Shared room/floor/cabin chat routing, plain React text, rate/length checks, channel drafts and keyboard elevator handler exist. Existing tests pass. Prior two-browser interaction evidence is historical; it was not repeated in this pass. |
| Voice privacy | Existing automated tests cover transition eviction, failed cleanup, expiring unused credentials and stationary outside listeners during a door change. New processor tests address a confirmed startup defect. Neither suite establishes real LiveKit audibility/privacy. |
| Cleanup and performance | Floor changes explicitly dispose meshes/nodes/materials/textures; scene teardown removes registered listeners and disposes ambient audio. Mocked processor restart tests confirm node/track/timer cleanup. Actual resource counts over repeated floor changes and real device swaps remain unmeasured. |

## Browser blocker and next acceptance work

Attempted to open `http://127.0.0.1:5174/?preview-floor=1` through computer use. It returned **“The browser access host is unavailable.”** No new screenshot, rendered-UI verification, browser console check, sustained FPS result or GPU cleanup measurement is claimed.

Priorities for the next session:

1. With participating authenticated users, verify same-room speech and stationary outside listeners through open doors, every entrance closing, automatic closures and reopened doors. Confirm muted rooms, cabin entry/exit and floor changes cannot leak previous-zone audio. Health flags alone are insufficient.
2. Repeat with floor-access revocation, expired/stale credentials, transport failure/reconnect, push-to-talk release during microphone startup, rapid microphone toggles, and input/output device changes. Check audible behavior and that old media tracks stop. Async client races were inspected but not established as fixed by this small processor patch.
3. Once browser access works, visually verify staff badges and run repeated lobby → IT → cabin → Social Media → lobby cycles while measuring meshes, nodes, materials, textures, event listeners, audio elements/tracks and browser memory. Include leave/rejoin and device changes; record a time series after warmup. Do not infer cleanup from the server RSS endpoint.
4. Walk every room and NPC pose, resolve the documented geometry/report discrepancy, then fill the decorative omissions from the brief.
5. Prepare and review a coordinated release after acceptance. These local changes do not change the multiplayer protocol. Do not mark the deployed feature acceptance complete based on this report.

## Reproduction commands

Run in the existing project unless noted:

```sh
npm test
npm run typecheck
npm run build -- --base=/ooooffice/ --outDir=/tmp/ooooffice-continuation-dist
node --import tsx --test tests/audio-settings.test.ts
git diff --check
```

The load run used a separate `/tmp/ooooffice-loadrun` working directory with symlinks to the project's `scripts`, `server` and `node_modules`, and **no `.env` file**:

```sh
LOAD_TEST_SECONDS=180 FRONTEND_ORIGINS=http://127.0.0.1:5174 npm exec -- node --import tsx scripts/building-loadtest.ts
```

The existing script creates a random local test key, binds its server to 127.0.0.1, and explicitly blanks database and voice credentials. Its JSON output is copied into this report's evidence directory. Never use this configuration in production.

## Rollback of this local patch

Review the Git diff and selectively revert only the six source/test paths above if needed. No database or production rollback is required because nothing was deployed. Preserve local reports and unrelated untracked files. Production rollback references remain historical in DEPLOYMENT.md.
