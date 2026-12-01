# Lobby and department defaults — 26 November 2026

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
