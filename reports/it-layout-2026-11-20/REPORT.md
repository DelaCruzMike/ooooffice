# New IT layout — local review, 2026-11-20

Status: implemented locally, not committed, pushed, or deployed. Production remains unchanged. User approval is required before deployment.

## Preview

http://127.0.0.1:5177/?preview-floor=1&preview-room=it-common

The development-only entry opens the actual new IT floor in a local simulation without login. WASD moves, Shift sprints, Space jumps, E interacts, C changes camera. Do not select Join shared lobby for this review. Local preview is independent of production players and is not a multiplayer voice test.

Restart if needed from the project folder:

```sh
npm run dev -- --host 127.0.0.1 --port 5177
```

## Implemented

- Unique IT layout with 15 named areas and an open central commons; accessible circulation connects workspaces, private offices, pantry, sleeping quarters and veranda. Server and Storage are on service edges.
- Adjacent Krams and Augustine offices; two guest chairs facing each private-office desk. Existing room identifiers remain stable.
- Engineering and Employees have 14 workstations each. Office partitions use 60% solid lower walls and 40% upper glass.
- Social Media-style commons furniture and five floor-independent activities; pantry has six tables and 24 bench positions with glass walls.
- Full-size 14 by 18 veranda, outdoor furniture, glass, city backdrop and ashtray bin; bins throughout; lockers beside elevator.
- Eight-seat meeting room, 50-seat tiered auditorium with accessible side ramp, CCTV room with two cubicles and 12 decorative preview monitors.
- Updated collision, navigation, minimap, signs, room settings, door/voice classification, cat anchors and floor-aware game state. Closed/locked rooms allow existing occupants to exit.
- Direct development preview skips onboarding and starts in the new commons. Previous local voice reliability work is preserved.

## Verification

98 tests passed, including seven new IT layout tests: room/furniture counts, route and seat reachability, sitting/standing, independent floor games, glass-room privacy, no-login preview movement, and exit from closed/locked rooms. Type checking and GitHub Pages subpath build passed. git diff --check passed.

```sh
npm test
BASE_PATH=/ooooffice/ npm run build
git diff --check
```

Browser: verified movement and a Connect Four turn without signing in; visually checked commons, manager office, pantry, CCTV, auditorium and veranda. No browser console errors observed. One normal-quality commons sample at 1440x900: 60.0 FPS, 16.6 ms frame time, 676 meshes, 317 materials, 60 textures. This is a spot check, not a sustained benchmark or a 50-user load result.

Screenshots: commons.jpg, manager.jpg, pantry.jpg, cctv.jpg, auditorium.jpg, veranda.jpg. Full test/build output is saved alongside this report.

## Remaining before release

User layout approval; participating-user voice/privacy/microphone checks on a shared patched test environment; coordinated release verification. CCTV screens are decorative, not live security feeds. The existing large physics bundle warning remains. No database migration was added for this layout.

Local multiplayer protocol is now 7 because floor geometry and activity state changed. Any later release must coordinate backend/frontend and publication guards; do not publish only one side. No deployment was performed during this task.

## Review revision — November 20, evening

Implemented eight requested refinements locally: contiguous seven-pair cubicle banks in both workrooms; seated Server Room PC using the normal workstation interface; full elevator enclosure with stone surround, trim, threshold, indicator and recessed interior; two locker benches and plants; eleven storage shelves with the central PC approach clear; decorative electric guitar, electronic drums, keyboard and acoustic panels in Lead Engineer; life-size transparent Hyeri standee generated from the supplied reference; corrected wall ownership matching so both EA offices consistently use the manager-style 60/40 solid/glass partitions.

99 tests pass, type check/subpath production build pass, diff whitespace check passes. Browser confirmed the Server Room Sit action opens Your workstation. Visually checked compact cubicles, EA glazing, elevator surround and music corner; browser error log empty. Instruments are decorative. No deployment or push. Preview URL unchanged. New screenshots use revision- prefixes.

## Released — November 20, 2026, 19:09 Manila

User explicitly approved manual deployment after automatic review blocked duplicate risk. Commit 732c2b8814d722af6ed444b38504c046be99247b is live on Render, deploy dep-dc02jrmi0phs73bgq0d0. Health confirms ok=true, protocol=7, accounts=true, voiceReady=true. GitHub Pages run44724632931 publication succeeded. Public lobby rendered without browser errors. Sound lab moved flush to corner. 99 tests/build passed. No migration. Real participating-user audio acceptance remains outstanding. Rollback must coordinate backend/frontend to6466c1b/protocol6.
