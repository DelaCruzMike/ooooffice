# Office life expansion — November 8, 2026

Implementation and deployment were explicitly authorized after the implementation plan. Deployment status and final references are recorded in DEPLOYMENT.md after verification.

## Source changes and assets

24 source/test/workflow files changed. New modules: shared/chat.ts, src/ZoneChat.tsx, src/ambient-audio.ts, src/render/office-life.ts, tests/office-life.test.ts. Updated building/world/engine/NPC configuration, server/OfficeRoom.ts, floor and character renderers, scene/input handling, preview, network connection, audio settings, app panels/CSS, existing tests, and Pages workflow. All new artwork and audio are procedural: no external images, copyrighted songs, or downloaded character assets.

## Floor plan and rooms

IT expands to an approximately 87.5 × 64 footprint. The west elevator landing and seven existing room identifiers remain intact. A connected southern wing adds Pantry, Common Area, Sleeping Quarters, and IT Employees Room; a 3-unit-wide side Veranda brings the registry to twelve locations. Engineering remains fourteen complete workstations; Employees adds another fourteen, each arranged as seven back-to-back pairs. Engineering is deeper; private offices retain their hierarchy and manager cats. Storage adds stocked shelves without blocking the inventory PC or entrance. Room signs, settings, minimap, chat and doors use the shared registry. All twelve entrances are covered by route tests.

The pantry reuses the existing counter/appliance and dining furniture builders. Six functional beds use floor-aware rest/stand interactions, privacy dividers, lockers and lamps. The common area adds sofas, collaboration seating and a screen. Workstation decorations, notices, clocks, framed art and cable management also enrich Social Media without moving its walls or games.

## Glass and veranda

Readable tinted glass, mullions and base rails share static collision boundaries. Private partitions and server/storage walls remain opaque. The veranda has continuous rail/safety collision, a controlled entry, plants, minimal seating, its own chat identity and door-based voice privacy. Staff routing excludes it. The detailed IT ceiling ends before the side balcony.

The city is a small, batched, deterministic low-poly background. Buildings, window bands, road, sidewalk, lighting and trees are static; four vehicles and five lobby street pedestrians use bounded local animation. No exterior entrance is playable. Existing camera collision checks include the glass boundaries.

## Lobby

Lobby footprint grows from 30 × 26 to 44 × 34; ceiling height increases from 3.4 to 7. Seating clusters, tables, refreshment counter/stools/appliances, plants, lamps, umbrellas and bins surround clear circulation. A receptionist provides access-request, directory and elevator guidance using existing access controls. Four ambient characters use capped, server-driven routines. The large aquarium reuses the fish system with a scaled display, cached materials and simple local fish motion; nearby synthesized hum respects environment/master levels. No water simulation or real-time reflection pass is added.

## NPCs and sound

Chester, Jay-R, Raymond, Ate Neko and Ate Minda retain unique authoritative identities. Two start in IT; randomized schedules move each staff member between IT and Social Media only when both source/destination are unobserved nearby. Transfers are off-screen service transitions, not passenger-elevator rides. Paths use shared collision, closed doors, reservations/separation and room-level NPC permissions. Unobserved ambient routines are suspended. Cats remain in the IT manager office.

Joms has synchronized patrol, idle and occasional 10–40-second guitar intervals with 45–135-second cooldowns. A strapped guitar follows the avatar and switches to a playing pose. Clients synthesize an original deterministic arpeggio using synchronized activity time, distance attenuation, music/master levels and matching voice zones. Browser interaction is required to unlock audio. No microphone audio or song recording is used.

Guards share pure-black unlit hat material and right-elbow/hand-mounted batons rotated forward. Shouts stop movement, face a nearby player when available, and use restrained synchronized upper-body/head motion with existing exact phrases and bubble timing. Bubble meshes are retained between empty intervals and cached text materials are reused.

## Elevator controls

G and 1–4 select permitted destinations only inside the cabin. Up/Down cycles allowed options and Enter confirms. Text fields and dialogs are excluded; the selected option, shared queue and destination remain visible. Mouse controls still work. Escape hides the panel; browser pointer-lock Escape behavior cannot be overridden reliably, so a click may be required to resume mouse-look. The oversized exterior directory is removed; compact lobby signage, elevator labels and HUD remain.

## Location chat and multiplayer

shared/chat.ts resolves a channel from authoritative floor/physical room/cabin identity. Doors affect voice privacy, not the room-based text channel. The server derives the outgoing zone, rejects stale/missing zones, rate-limits messages to one per 800 ms, bounds them to 500 characters and routes only to matching current occupants. React renders plain text, never message HTML. Chat is not stored in snapshots or the database.

The bottom-right panel shows channel, sender/time, unread count, collapsible history and Enter-to-send. Drafts are keyed by channel, with a channel-change notice. Focus pauses avatar input and releases pointer lock; sending/closing restores keyboard control. The people panel remains available separately.

Protocol is incremented from 5 to 6 for coordinated publication. Floor grants, approval, roles, inventory URL, microphone context initialization and existing recreation systems remain. No database migration or credential changes are required. Test token/placement support is limited to development browser builds and localhost test servers; production health must report loadTesting=false.

## Verification

- 75 automated tests pass, including the existing 69 cases (expected room/NPC totals and chat payload updated).
- New tests: two distinct fourteen-cubicle rooms; twelve locations; all IT bed exits/rest/stand; room/floor/cabin text isolation; stale/missing zones; rate and length limits; veranda bounds; NPC identity uniqueness and restricted rooms.
- Actual two-browser sessions connected to a localhost-only synthetic server: same-pantry delivery, unread count, plain-text script-like content, no avatar movement while typing, and IT-vs-Social-Media pantry isolation verified.
- Browser keyboard check: walk to elevator, call/enter, press 1, synchronized queue/travel/arrival; typing 3 in chat did not select Floor 3.
- Local browser smoke checks: lobby, glass street view, IT Employees Room, narrow veranda, normal and low graphics, no captured console errors.
- Desktop IT sample: about 60.18 FPS / 16.9 ms, 621 meshes, 233 materials, 42 textures. Low-graphics lobby sample: about 60.10 FPS / 15.7 ms, 454 meshes, 130 materials, 20 textures. These are spot samples, not sustained benchmarks.
- 50-client/60-second isolated load test passed: zero disconnects, five door cycles, atomic five-person capacity/sixth rejected, synchronized arrival, floor-scoped NPC snapshots. Final-source run: mean tick 2.58 ms, peak 38.38 ms, 11,222 bytes/client/second, RSS 244.1 MB, heap used 73.2 MB. Raw report: loadtest.json.
- TypeScript and /ooooffice/ production build pass. Existing lazy physics bundle still produces a size warning.

## Commands

Run from the existing ooooffice directory:

    npm test
    npm run typecheck
    npm run build -- --base=/ooooffice/
    npm run loadtest:building
    npm run dev -- --port 5174

The load-test script creates its own isolated local server and disables production database/voice services. Browser test server uses NODE_ENV=test, ENABLE_LOAD_TEST=true, a local-only LOAD_TEST_KEY, explicit localhost FRONTEND_ORIGINS, and empty production service credentials. Never enable those test options on Render.

## Publication and rollback

Published commit 6466c1b92044e8a850a7aa57bd15fa542d4ed443 to DelaCruzMike/ooooffice main. Render deployment dep-dbnq2v3l550s73fsr49g is live; GitHub Actions run 42419055883 completed successfully and published Pages after the protocol-6 guard passed. Public health reports protocol 6 with accounts and voice ready. Public lobby rendering and an empty browser error log were verified. See DEPLOYMENT.md and live-lobby.png. If rollback is needed, revert frontend and backend together to b45c6c997628412d6a7026d60872cf7018c0d0ba (protocol 5). No database rollback is needed.

## Known limitations and next checks

Real multi-user microphone/device changes and private voice transitions still need participating users; local tests do not prove end-to-end LiveKit audio. Long-duration GPU/audio/listener leak measurements and exhaustive visual review of every NPC pose remain follow-up checks. NPC floor transfers use off-screen scheduling, not simulated elevator journeys. Guitar audio is a synthesized instrumental, not a sampled acoustic guitar. Floors 2 and 4 remain intentional placeholders. Recommended next steps: participating-user audio acceptance, longer production observation, and further furniture/art refinement based on user walkthroughs.

## Exact changed source paths

- src/network.ts
- src/audio-settings.ts
- src/ambient-audio.ts
- src/scene.ts
- src/preview.ts
- src/render/office-life.ts
- src/render/art.ts
- src/render/building-art.ts
- src/render/npc.ts
- src/App.tsx
- src/BuildingPanel.tsx
- src/AudioSettings.tsx
- src/ZoneChat.tsx
- src/styles.css
- shared/npcs.ts
- shared/engine.ts
- shared/chat.ts
- shared/building.ts
- shared/world.ts
- server/OfficeRoom.ts
- tests/office.test.ts
- tests/office-life.test.ts
- tests/building.test.ts
- .github/workflows/pages.yml

## November 17, 2026 continuation

Current baseline and deployment were rechecked. Local staff-label and microphone-startup fixes, 79 passing tests, a production build, a three-minute isolated 50-client run, and remaining acceptance gaps are recorded in [CONTINUATION-2026-11-17.md](CONTINUATION-2026-11-17.md). No new deployment was performed; the November 8 release above remains live. Browser verification was blocked by an unavailable browser access host.

## Voice lifecycle follow-up — November 17, 2026

Additional local microphone/connection race fixes and twelve regression cases bring the suite to 91 passing tests. Build and local audio-panel smoke checks passed. See [VOICE-RELIABILITY-2026-11-17.md](VOICE-RELIABILITY-2026-11-17.md) for exact changes, evidence and the outstanding participating-user checklist. Nothing from this follow-up has been deployed.
