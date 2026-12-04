# Department room defaults

Social Media supplies the interior standard for every finished department floor. The canonical definitions are in `shared/department-interiors.ts`; both Social Media and IT apply them before collision data is built.

| Format | Standard contents | Minimum room footprint |
| --- | --- | --- |
| Commons | TV and console, three sofas, coffee table, pool, bowling, chess, Connect Four, darts, bookshelf | 30 × 18 |
| Pantry | Six canteen tables with 24 bench positions, service counter, refrigerator, water dispenser, lockers | 14 × 16 (compact layout from 12.5 × 10) |
| Sleeping quarters | Twenty beds in four columns and five rows, individual privacy panels, accessible bed exits | 12 × 17 |
| Department manager | Executive workstation, two guest seats, bookshelf and aquarium | 9 × 10 |
| Small meeting room | Conference table, eight chairs, presentation screen, whiteboard and cabinet | 11 × 10 |
| Auditorium | Fifty seats on five tiers, central aisle, stage and presentation screen | 20 × 14 |

When preparing a new department floor, choose its own room positions, circulation, door placement and color palette. Register all six rooms through `applyDepartmentDefaults({common, pantry, sleeping, manager, meeting, auditorium}, store)` before marking the floor prepared; the required mapping prevents missing amenity formats. Do not copy another floor's global room coordinates. The factory validates room sizes and generates furniture, seats, bed exits and commons activities relative to each room. The lower-level `applyDepartmentInterior` is available when replacing one room.

Apply the defaults before building colliders. Keep personalized objects, plants and bins separate: the helper preserves them along with existing seat, bed and game IDs. For a new floor, register the generated activities with its own game state and render auditorium tiers relative to the new auditorium room. Unfinished Administration/HR and Sales floors remain under preparation until their distinct floor plans are constructed.

The factory does not copy personal displays such as the Social Media manager's motorcycle or IT manager's cat furniture and cutout.

## Fitting a floor plan

Size each room to its contents, not the other way round: amenity rooms use exactly the template sizes above; workrooms are their desk rows plus about 1.5 m of walkway at each end. Neighbouring rooms share walls, and every outer room's back wall is the facade. Circulation is limited to the lift hall, corridors that doors open onto, and open rooms such as the Commons. List the walkable rectangles in the floor's `areas`; walls, facade glazing, slab, ceiling and minimap all follow that outline. `tests/it-fitment.test.ts` shows the checks to copy for a new floor, including the flood fill that rejects sealed dead pockets.

## Elevator

The lobby elevator is the building standard (`LIFT` in `shared/building.ts`). Every floor draws the same car with `elevatorLanding`, sets the landing `LIFT.setback` metres in front of a solid core wall, adds the `liftCollider` shell behind the doors, and gets the lobby's limestone landing apron. Keep at least 5 m of clear hall in front of the doors.

## NPC spacing

NPCs repel each other like magnets: `NpcSystem.separate` eases any two that come within personal space apart every tick, with a slight sidestep for passing. Staff at fixed posts, seated guests and the playing musician hold position and the other NPC yields. New NPC types get this automatically; mark a new fixed-post role in `anchored()`.
