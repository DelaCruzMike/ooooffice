# High-rise expansion — local implementation and verification

Date: 2026-11-08. Multiplayer protocol: **5** (live v0.4 uses 4).

**Production was not changed. No production push, migration, backend deploy, or frontend publish was performed. This is a local candidate, not a release sign-off.**

## Implemented

- Shared five-stop registry: G Lobby, 1 IT, 2 Administration & HR, 3 Social Media / Marketing, 4 Chatting / Sales. Existing Social Media room IDs remain unchanged; IT IDs use `it-` prefixes.
- Local lobby preview and authenticated lobby entry. Verified sign-in is separate from employee approval. Pending visitors have lobby movement/chat/voice and an access-request action. Department access is checked on the server.
- Floor grants and separate manager grants; owners/administrators keep all-floor access. Room-management and inventory endpoints enforce authority. Floor managers cannot use member administration. Revocation retires voice and returns users to the lobby, or disconnects them if cleanup fails.
- One server, one 50-player building capacity. Detailed player/NPC/door/room state is filtered by floor or cabin. Elevator status is shared. Chat carries floor/cabin identity and is delivered only to the corresponding scope; changing floor/cabin clears the local chat display.
- Shared five-person elevator with idle/opening/open/closing/moving phases, timestamps, FIFO deduplicated calls, passenger grant checks, obstruction reopening, one-second doors, five-second dwell, two seconds per floor, and synchronous passenger arrival. Both walking through the entrance and explicit enter/exit controls are supported. Disconnect releases a slot immediately. Cabin destination selection is disabled during travel.
- Lobby reception, furniture, plants, directory, ceiling and lighting fixtures, active elevator and marked inactive service door. Social Media landing is at the west corridor end between Pantry and CDT; those rooms and entrances are preserved.
- Floors **2 and 4 intentionally contain only landings/corridors/signage and “Floor under preparation” treatment**. No invented department rooms.
- IT's seven rooms, exactly fourteen engineering cubicles, private offices, manager bookshelf/cat furniture, server racks/cooling/cables, organized storage and inventory PC. Room collisions, doors, labels, map, settings and voice resolver are connected.
- Chester, Jay-R, Raymond, Ate Neko and Ate Minda, with purple IDs and original uniform/prop geometry. Three distinct cats: Wesley, Nami and Oli. Server-driven routines include A* paths, closed-door avoidance, destination reservations, local separation, blocked-path replanning, independent guard pauses/phrases and cleaning poses. Cats stay in the manager office, visit bowls and can rest on the tower. Text meows only.
- Approved avatar IDs show authoritative name/department/role; visitors are marked separately. Nearby badge inspection is available. Label textures are reference-counted and reused while shared.
- Shared door-aware voice resolver: open rooms use floor proximity, all configured entrances must be closed for privacy, room mute overrides, cabin separate. Door transitions retire old credentials before committing state; failures retain the previous door state. Versioned zone identities and stale-request rejection protect transitions. Stationary occupants and automatic closures go through the same coordination path. Client transition conflicts retry while retaining listening/microphone intent. The existing create-tracks/audio-context-before-processor microphone fix remains.
- Inventory URL stored under `office_config['it:inventory']`; HTTP(S) only, credentials rejected, clear supported, external links use `noopener noreferrer`. Unconfigured message: “Inventory link has not been configured.”
- Floor geometry is built on demand and departed geometry/materials/textures/rigs are disposed. A loading mask covers pending builds. Static geometry batching, inactive-floor NPC suspension, a capped path-planning budget and per-section snapshot deltas reduce work.

## Verification performed

See `tests.txt`, `building-loadtest-report.json`, and `regression-loadtest-report.json` alongside this report.

- Original 55 tests retained; one existing voice-boundary test now explicitly closes its room door, matching the new open-door proximity semantics.
- 69 total tests passed, including floor grants, pending-user snapshot restrictions, exact IT workstation count, room/seat reachability, URL validation, elevator capacity/FIFO/mixed grants/obstruction/revocation/disconnect, NPC bounds, seating/jumping, stationary-listener privacy cleanup, and snapshot-baseline regression.
- TypeScript check and GitHub Pages `/ooooffice/` production build passed. Existing large lazy physics chunk still produces Vite's size warning.
- Original recreation/door regression: 50 clients for 30 seconds, then convergence checking; 51st connection rejected, recreation shots and door admission ran, no unexpected disconnects.
- Combined building test: 50 real local WebSocket clients, 60 seconds, all floors, five cabin passengers, six simultaneous boarding attempts, queued destinations, NPC movement, five door cycles. Synchronized arrival, filtered snapshots and zero disconnects passed.
- Building test simulation timing: mean **1.11 ms**, peak **50.51 ms**, 1,202 measured simulation ticks. The peak is above one nominal 50-ms server interval and merits a longer profiling run. These timings cover simulation, not the complete serialization/network interval.
- Building test payload: **27,244,721 JSON bytes** counted before transport encoding, approximately **9.08 KB/client/second** over the configured test duration. This is a payload estimate, not measured wire bandwidth.
- End-of-run RSS **242,499,584 bytes** (~231 MiB); heap used **65,417,096 bytes** (~62 MiB). These are end samples, not peak-memory measurements.
- Browser at 1280×800: lobby ~60 FPS; IT normal ~60 FPS / 16.7 ms sampled frame; IT low mode ~60 FPS / 16.7 ms; Social Media ~60 FPS. IT scene sample: 252 meshes, 116 materials, 22 textures. Lobby: 91 meshes, 49 materials, 9 textures. Social Media: 742 meshes, 269 materials, 39 textures. These are local preview samples, not sustained percentile benchmarks or 50-avatar browser tests.
- Browser walkthrough: walked into lobby elevator, selected IT, arrived, opened doors and walked out; inspected manager office/cats and IT room-management/graphics controls. No captured browser errors. Screenshots: `lobby.png`, `it-manager.png`, `social-media.png`.

## Still requiring verification / limitations

This candidate does **not** yet satisfy every release acceptance check:

1. Real multi-user LiveKit audio checks need a nonproduction voice service and participating users: room-open proximity, room-closed privacy, stationary outsiders, automatic closure, stale tokens, reconnect failure, microphone toggling and device changes. Local tests use controlled voice-removal substitutes; no actual conversation privacy claim is made from them.
2. The additive SQL migration was generated locally with the official Supabase CLI, but was not executed against a database. Docker CLI exists, but its daemon socket is unavailable. Validate backfill, defaults, RLS and service-role access against a disposable copy before production.
3. No matched v0.4 browser benchmark was captured. The sampled FPS above cannot establish performance parity. A sustained same-machine, same-camera normal/low-quality comparison remains outstanding.
4. Repeated floor switching disposal is implemented, but an extended resource-leak soak covering GPU allocations, listeners and audio tracks was not completed. End-point scene counts do not prove absence of leaks.
5. The combined load run is one minute, not a long-duration soak. Slow-network floor-loading behavior, repeated reconnects and permissions changed during a real multi-client journey need longer integration testing.
6. NPC navigation, cat tower movement and hand props are functional procedural implementations; complete visual review of every route, narrow passage, sweeping pose and tower ascent is still needed. No recorded cat audio is included.
7. Door resolver supports multiple configured entrance IDs, but the current room layouts each use one configured entrance; a real multi-entrance room fixture needs integration verification.
8. Floors 2 and 4 are intentional placeholders. Visual furnishing uses the existing procedural low-poly style. Full architectural art polish and cast-shadow upgrades are not claimed.

## Local commands

Run from `/Users/michael/Documents/ChatGPT/Socmed Ooooffice/ooooffice`:

```sh
npm ci
npm test
npm run typecheck
npm run build -- --base=/ooooffice/
npm run dev -- --port 5173
```

Separate terminal for isolated load runs (cloud services are explicitly disabled by the scripts):

```sh
LOAD_TEST_SECONDS=30 npm run loadtest
LOAD_TEST_SECONDS=60 npm run loadtest:building
```

Development-only previews:

- `http://127.0.0.1:5173/` — local lobby
- `http://127.0.0.1:5173/?preview-floor=1` — IT
- `http://127.0.0.1:5173/?preview-floor=3` — Social Media

Development preview query options are not enabled in the production build. For authenticated local integration, configure separate test Supabase/LiveKit services using `.env.example`; do not point those tests at the live building.

## Migration and later publishing sequence — not executed

Migration: `supabase/migrations/20261107203258_building_access.sql`.

1. Back up memberships and office_config. Record deployed backend/frontend revisions. Confirm the deployment is targeting the intended environment.
2. In a disposable database containing the existing `supabase/001_office.sql` schema and representative memberships, apply the new migration transaction. Verify approved existing members get `['3']`, pending members get `[]`, existing roles/approval are unchanged, new rows default to empty grants, manager grants default empty, and anon/authenticated table privileges remain revoked with RLS enabled.
3. Exercise authenticated inventory read/update/clear and manager/nonmanager authorization against that database.
4. Complete the outstanding audio, leak, performance and longer multi-user checks above. Do not promote on this report alone.
5. On a later explicitly authorized release, schedule a coordinated frontend/backend maintenance window. Drain existing protocol-4 connections, apply the additive migration, release the protocol-5 backend and matching Pages frontend, and verify health reports protocol 5. Publish the built `dist` using the repository's existing Pages workflow; backend uses the existing Render configuration. Do not run mixed protocol versions as one release.
6. Verify fresh visitors land in G, approved legacy members can reach 3, owners/admins all floors, floor managers cannot grant access, and reconnects return to G. Then perform the real-client voice/privacy smoke test before reopening general access.

## Rollback

- Stop new admission and retire active voice sessions first.
- Restore **both** the previous v0.4 backend and frontend together; protocol 4 and 5 are incompatible.
- Prefer leaving the additive columns and IT inventory key in place: v0.4 ignores them, and this preserves newly entered grants/settings. Do not delete member rows or overwrite roles/approval.
- If an explicit database rollback is required after a backup and export of new grants, remove only `memberships_valid_floors`, `memberships_valid_managed_floors`, `floors`, `managed_floors`, `access_requested`, and the `it:inventory` config key. Keep RLS and existing table grants unchanged. Dropping these columns loses new permission/request data, so schema removal is not the default rollback.
