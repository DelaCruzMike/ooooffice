# IT floor fitment, lobby-standard elevator and NPC spacing — local review, December 3, 2026

Status: implemented locally for review on branch `it-floor-fitment-2026-12-03`. Not merged to `main`, not deployed.

Preview (dev server on port 5177, no login):
- IT floor from the elevator: http://127.0.0.1:5177/?preview-floor=1
- IT Commons: http://127.0.0.1:5177/?preview-floor=1&preview-room=it-common
- Any spot: `?preview-floor=1&preview-at=x,z,facingDegrees` (development builds only), e.g. the elevator straight on: http://127.0.0.1:5177/?preview-floor=1&preview-at=-26.5,0,-90

## What changed

### IT floor plan, cut to size
The floor went from a 104 × 92 m rectangle with large gaps to a compact plan of about 2,900 m² of walkable floor. Rooms share walls; every outer room's back wall is the building facade; the only circulation is the lift hall, a 3 m corridor on each side of the middle band, and the open Commons.

| Room | Before | Now |
| --- | --- | --- |
| Engineering & Developers | 32 × 18 | 17 × 10 |
| IT Employees Room | 32 × 18 | 17 × 10 |
| IT Department Manager | 14 × 16 | 11 × 10 (shared manager standard + cats' corner) |
| Lead Engineer Office | 14 × 10 | 11 × 8, directly beside the manager (shared wall) |
| EA — Krams / EA — Augustine | 12 × 12 each, 2 m apart | 8 × 9 each, shared wall |
| Sleeping Quarters | 16 × 18 | 12 × 17 (template size) |
| Small Meeting Room | 12 × 12 | 11 × 10 (template size) |
| Server Room | 10 × 16 | 8 × 10 |
| Storage Room | 10 × 14 | 9 × 10 |
| CCTV Room | 14 × 10 | 12 × 8 |
| Veranda | 14 × 18 | 6 × 18 balcony, four tables in a row |
| Pantry, Commons, Auditorium | unchanged template sizes | unchanged |

Layout (west → east): lift hall · Manager over Lead · Commons · Krams over Augustine · Veranda. North row: Pantry, Engineering, Server, Storage, CCTV. South row: Sleeping, Auditorium, IT Employees, Small Meeting. The outline steps with the rooms (e.g. the pantry and sleeping quarters are deeper), so there is no unused floor behind any room.

All 15 room identifiers, seat/bed/game counts, cats, staff, the sound lab, standee, lockers and inventory computer are kept. Furniture is now placed relative to each room's centre (`rel()` in `shared/building.ts`), so a room can be moved or resized in one place.

### Elevator standard on every floor
The lobby elevator is now the documented building standard (`LIFT` in `shared/building.ts`): the same car on every floor, set 2.75 m in front of a solid core wall, with a solid shell behind the doors, and on non-lobby floors the lobby's limestone landing apron with brass edging. On IT the elevator previously stood in front of glass; it now sits on a solid lift-core wall like the lobby. Floors 2 and 4 use the same setback. The IT directory sign beside the lift was mirrored and now reads correctly.

Limitation: on Social Media (floor 3) the corridor at the lift is 4 m wide, narrower than the 5.8 m car, so the car stays recessed in the wall there. Its visible front is identical; making it protrude like the lobby needs the pantry/CDT walls moved, which was not requested.

### NPCs keep their distance
`NpcSystem.separate` runs every tick on every floor: when two NPCs come within personal space (about 1 m between people, 0.7 m between cats) they ease apart at up to 1.6 m/s, with a slight sidestep so people passing in a corridor slide by. Staff at fixed posts (receptionists, bartender, entrance security), seated guests, the playing musician and a cat up its tower hold their spot and the other NPC yields. Moves stay on standable floor, respect room access rules and closed doors, and keep cats in the manager's office.

## Validation
- 121/121 automated tests pass (114 previous, updated where they pinned old geometry, plus 7 new): fitted sizes, no overlapping areas, rows with no gaps, a flood fill proving every standable spot is reachable from the elevator (no sealed pockets), no doubled walls, the elevator standard on floors 1/2/4, two NPCs dropped on one spot separating, and a 2-minute run where no two NPCs on a floor come within 0.5 m.
- The flood-fill test caught and fixed two real dead pockets (between the lockers and the lift, and a storage corner).
- Typecheck and the `/ooooffice/` production build pass; existing large-bundle warning remains.
- Isolated 50-client, 60-second building load test (`npm run loadtest:building`, cloud services disabled): passed, 0 disconnects, five-person lift admission with the sixth rejected, synchronized arrival, mean server tick 2.2 ms (max 50.6 ms), about 13.3 KB per client per second, 44 MB heap used.
- Browser walkthrough (local dev): lift hall and elevator, floor plan, manager, engineering, sleeping, storage, veranda, lead. Screenshots in this folder.

## Release notes
Protocol 9 (geometry changed). Deploy the Render backend first, then let Pages publish; the Pages workflow now waits for protocol 9. No database migration. Rollback: frontend and backend together to `8b80927` (code `339d62b`) / protocol 8.

## Revision 2 — review notes from December 3 (local, not deployed)

Checklist of every item requested, with where to look:

- [x] **Elevator surround is solid**: players and NPCs (including guards) can no longer walk into the stone frame either side of the doors, on the lobby, IT, and floors 2 and 4. The doorway itself stays open. (`liftColliders` in `shared/building.ts`)
- [x] **IT DEPARTMENT sign redesigned**: framed dark-green panel with brass trim, the four-petal brand emblem, a large "IT DEPARTMENT" title and "LEVEL 01 · ENGINEERING & OPERATIONS"; "Commons → / Workrooms ↑" removed. Planters frame it. (`rev2-it-sign.jpg`)
- [x] **Engineering file cabinet**: tucked into the front-left corner, flush to both walls, drawers facing the room.
- [x] **Engineering printer**: tucked into the front-right corner, flush to both walls, facing the room.
- [x] **Engineering "ooooffice / A little closer" screen removed**; replaced by one big 6 m team bulletin board in its place; the small pinboard on the left is gone. (`rev2-engineering-bulletin.jpg`)
- [x] **Commons title removed** (no floating "THE COMMONS" sign).
- [x] **Commons separated from the offices**: 3 m walkways (about three people wide) between the Commons and the Manager/Lead offices and between it and the Krams/Augustine offices. Office doors now open onto the walkways, not into the Commons. (`rev2-commons-walkway.jpg`)
- [x] **Commons glass walls** like the pantry, with an opening on each side so it stays a public, doorless space.
- [x] **Storage**: the floating "INVENTORY / E — Open computer" label is gone; the "Open Inventory Computer" prompt appears when you walk up to the desk.
- [x] **Veranda**: "TAKE A BREATH" sign removed; open pathways at both ends, so you can walk through it from the north corridor to the south corridor and on to the Small Meeting Room. It moved to the east end of the floor to make room for the walkways. (`rev2-veranda-pathway.jpg`)
- [x] **EA — Krams**: file cabinet in the corner facing the room; "EA · KRAMS" board removed.
- [x] **EA — Augustine**: file cabinet in the corner facing the room; "EA · AUGUSTINE" board removed.
- [x] **Small Meeting Room**: cabinet in the corner facing the table; the "All Together / Ideas worth sharing" panel replaced by a 6 m projection screen with a projected slide and a ceiling projector; bulletin board kept; table now has smooth rounded ends. (`rev2-meeting-room.jpg`)
- [x] **IT Employees Room**: screen replaced by the big bulletin board; cabinet and printer pushed tight into the corners (they already faced the right way).
- [x] Server Room, CCTV Room, All Together Auditorium, Sleeping Quarters: no changes, as requested.

Also tidied for consistency (not requested): the Manager's and Lead's cabinets now stand flush against the wall facing the room; the rounded meeting-table shape is the shared table, so the Social Media meeting table gets the same smooth ends.

Validation: 126/126 tests (5 new: elevator surround on every floor, Commons walkways/glass/openings, veranda pass-through, cabinets and printers flush and facing the room, bulletin and projection screen), typecheck and `/ooooffice/` build pass; browser checks of the sign, Engineering board, Commons walkway, meeting room and veranda pathway. Isolated 50-client, 60-second load test passed again: 0 disconnects, mean server tick 2.7 ms (max 52 ms).

## Revision 3 — December 3 evening (local, not deployed)

- [x] **Commons open again**: glass walls removed; the Commons stays where it is with the 3 m walkways either side. The TV now stands on its own stand.
- [x] **EA — Augustine flipped**: mirror image of Krams. Bookshelf moved to the opposite wall and the desk faces the other way, so you walk in behind the guest chairs instead of beside the desk; the cabinet sits in the far corner facing the room.
- [x] **Department Manager turned to face the door**: desk on the door's axis, the manager's chair behind it, the bookshelf on the wall behind, guest chairs between desk and door. (`rev3-manager.jpg`)
- [x] **Manager's aquarium** in the corner right beside the bookshelf, with the cat food and water bowls in front of it.
- [x] **Manager: cabinet and litter box swapped**: the cabinet is in the far corner facing the room; the litter box joins the cats' corner (tower, bed, litter) along the back wall.
- [x] **Manager: Hyeri standee in a corner**; bin beside the desk; planter by the door.
- [x] **Lead Engineer turned to face the door** the same way; bookshelf behind; "GOOD WORK, TOGETHER" board removed.
- [x] **Sound lab** in the corner beside the door, at least 2 m from every chair. (`rev3-lead-sound-lab.jpg`)
- [x] **Commons sofas in a U** open toward the TV and PS5; the screen-facing sofa now sits behind the coffee table. (`rev3-commons-u-sofa.jpg`)
- [x] **"LANE 01" label removed** from the IT bowling lane.
- [x] **Second pool table** to the right of the first. It is furniture only for now; it becomes playable when the Commons games are reworked next.
- [x] **Connect Four beside the chess table**, with its game position moved with it.

Validation: 128/128 tests (new: Commons open with walkways, managers/leads facing their doors, EA entry behind the guest chairs, sound-lab clearance, U sofas, two pool tables, Connect Four beside chess), typecheck, `/ooooffice/` build, and the 50-client load test (0 disconnects, mean tick 2.8 ms).

## Revision 4 — December 3 night (local, not deployed)

- [x] **Manager**: "LEAD WITH CARE" board removed. Desk, chairs and bookshelf moved onto the room's centre line; the door was centred too, so the manager looks straight at it. The aquarium now stands along the same wall right beside the bookshelf, cat bowls in front of it.
- [x] **Lead Engineer**: desk, chairs and bookshelf centred; trash bin tucked into the far-left corner. The door stays beside the sound lab (about 2 m off the desk's line) so the lab keeps its corner.
- [x] **Commons — Connect Four** moved to the left of the chess table, side by side.
- [x] **Commons — pool tables** side by side with 3.5 m between them; the new table is on the left. The playable table moved with its game position, and neither table blocks the TV. (`rev4-pool-tables.jpg`)
- [x] **Veranda as a balcony**: no walls, open to both corridors, with a waist-high glass guardrail and handrail along the building edge only. (`rev4-veranda-balcony.jpg`)

Validation: 128/128 tests (updated: centred desks and bookshelves, lead bin in the corner, Connect Four left of chess, pool tables side by side and clear of sofas and TV, open balcony with guardrail), typecheck, `/ooooffice/` build, 50-client load test (0 disconnects, mean tick 1.8 ms).

## Revision 5 — final layout pass (local, not deployed)

- [x] **Pool tables** turned to run the same way as in a pool hall: long sides facing each other across a 1.85 m walkway, level with each other; the new table on the left, the playable one on the right with its game position at its foot. (`rev5-pool-tables.jpg`)
- [x] **Connect Four** in the chess table's row and turned the same way (players sit east and west of both), right beside the chess table instead of behind it. Its game position moved with it. (`rev5-chess-connect4.jpg`)

Validation: 128/128 tests, typecheck, `/ooooffice/` build and the 50-client load test pass.

## Revision 7 — Commons restored, pool tables only (December 4, local, not deployed)

- [x] **Undone**: the zone relocation from revision 6 was reverted in full (commit `9225da4`); the TV and U sofas, chess and Connect Four, bowling lane and darts are back exactly where they were approved.
- [x] **Pool tables only**: moved to the middle of the Commons, parallel and side by side (long sides facing, 2.35 m walkway): table 1 mid-west, table 2 (the playable one) mid-east. Nothing else moved. (`rev7-pool-tables-middle.jpg`)

Validation: 128/128 tests (pool-table check now requires one table each side of the Commons' centre line, in the middle band), typecheck and `/ooooffice/` build pass.

## Revision 8 — pool tables turned 90° (December 4, local, not deployed)

- [x] The pool-table pair is turned to match the chess and Connect Four pair: each table runs east-west, one north of the other, long sides facing across a 2.25 m walkway, still in the middle of the Commons (not behind the chess table). The playable table is the south one; "Play eight-ball" is at its east end. Nothing else moved. (`rev8-pool-tables-turned.jpg`)

Validation: 128/128 tests, typecheck and `/ooooffice/` build pass.
