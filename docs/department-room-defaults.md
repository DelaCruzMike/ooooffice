# Department room defaults

Social Media supplies the interior standard for every finished department floor. The canonical definitions are in `shared/department-interiors.ts`; both Social Media and IT apply them before collision data is built.

| Format | Standard contents | Minimum room footprint |
| --- | --- | --- |
| Commons | TV and console, three sofas, coffee table, pool, bowling, chess, Connect Four, darts, bookshelf | 30 × 18 |
| Pantry | Six canteen tables with 24 bench positions, service counter, refrigerator, water dispenser, lockers | 14 × 16 |
| Sleeping quarters | Twenty beds in four columns and five rows, individual privacy panels, accessible bed exits | 12 × 17 |
| Department manager | Executive workstation, two guest seats, bookshelf and aquarium | 9 × 10 |
| Small meeting room | Conference table, eight chairs, presentation screen, whiteboard and cabinet | 11 × 10 |
| Auditorium | Fifty seats on five tiers, central aisle, stage and presentation screen | 20 × 14 |

When preparing a new department floor, choose its own room positions, circulation, door placement and color palette. Register all six rooms through `applyDepartmentDefaults({common, pantry, sleeping, manager, meeting, auditorium}, store)` before marking the floor prepared; the required mapping prevents missing amenity formats. Do not copy another floor's global room coordinates. The factory validates room sizes and generates furniture, seats, bed exits and commons activities relative to each room. The lower-level `applyDepartmentInterior` is available when replacing one room.

Apply the defaults before building colliders. Keep personalized objects, plants and bins separate: the helper preserves them along with existing seat, bed and game IDs. For a new floor, register the generated activities with its own game state and render auditorium tiers relative to the new auditorium room. Unfinished Administration/HR and Sales floors remain under preparation until their distinct floor plans are constructed.

The factory does not copy personal displays such as the Social Media manager's motorcycle or IT manager's cat furniture and cutout.
