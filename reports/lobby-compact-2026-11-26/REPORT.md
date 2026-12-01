# Compact staffed lobby — local review, November 26, 2026

Preview: http://127.0.0.1:5177/?preview-floor=G

Status: local only. No commit, push, or deployment. This supersedes the lobby layout in `reports/lobby-2026-11-26/REPORT.md`; the earlier sprint, trash bin, and department room template changes remain intact.

## Implemented

- Lobby reduced from 44 × 34 to 32 × 30. Center seating island removed; continuous entrance-to-elevator walkway and a clear reception frontage.
- Eight side seating groups with magazines/newspapers on tables. 48 bench seats and four close-set bar stools. Two stools are reserved for seated NPCs, leaving 50 player seats.
- Cocktail bar stays on arrival-facing left, aquarium on right. Corner coffee station includes espresso machine, coffee urns, cups, and pastry tray; nearby E prompt gives a local coffee acknowledgement.
- Three receptionists at fitted rear reception, with an oversized Ooooffice wordmark and four-petal emblem on the wood wall. Physical directory board removed.
- Reception conversations accept typed questions and suggested questions. Deterministic local answers use the actual floor metadata; IT is Floor 1, Social Media Floor 3, HR Floor 2 and Sales Floor 4 remain under preparation. Access requests retain the existing approval flow.
- Bartender alternates cocktail shaking and service. Two women at the bar chat and sip drinks. Four varied visitors walk, read, check phones, or pause around the lobby.
- Entrance metal detector and baggage scanner, with security guard who approaches around the detector post, performs a 4.5-second check, and returns. Leaving the detector cancels the check safely. These are scene interactions and do not change account permissions.
- Seat actions and nearby-seat prompts exclude seats held by NPCs. Existing department staff, cats, and IT objects preserved.

## Validation

- 114 automated tests passed; typecheck and production build passed. Existing large-bundle warning remains.
- Geometry checks cover continuous center circulation, furniture bounds, every seat approach, public seat use/exit, reserved-seat rejection, amenity approaches, and valid NPC positions.
- NPC checks cover bartender/reception/guest activity phases and the security approach/check/return route.
- Browser walkthrough: entrance screening, central route, reception frontage, IT and HR questions, bar guests and bartender, coffee prompt, and floor map. No browser errors observed. Development hot reload emitted an existing multiple-auth-client warning; a fresh preview reload did not require sign-in.
- Screenshots: `lobby.jpg`, `security.jpg`, `bar.jpg`, `coffee.jpg`, `reception-questions.jpg`, and `floor-plan.jpg`.

Protocol remains local version 8; live version 7 is unchanged. A future approved release must coordinate backend protocol 8 before the matching Pages frontend.
