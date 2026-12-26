# Phone version — 2026-12-26

Branch `phone-2026-12-26`, from `main` `b9e8fa9`. Not deployed. Protocol stays 14 (no message, geometry or movement change), but the server changed, so a release needs a Render deploy as well as Pages.

## What changed

- **Landscape only** on phones. Held upright, a phone shows only "Turn your phone sideways". On Android the button there (and "Step inside") switches to full-screen landscape; on iPhone the person turns it, with a hint about the rotation lock. The installed Android app opens in landscape. Tablets work both ways.
- **Layout** upright and sideways: bottom toolbar (upright) or slim side strip (sideways), full-screen panels, chat above the keyboard with an unread badge, floor plan with a list of rooms to tap.
- **Touch controls**: a thumbstick that starts where the left thumb lands, look by dragging anywhere else, Run, Jump and one action button whose icon shows what it will do. Two fingers work at once.
- **Games**: pool table turned on upright phones; pool, bowling, darts, chess and Connect Four fit both ways up.
- **Picture**: phones were drawn at half resolution; they now start sharp and lower resolution only if frames are slow. Less drawing while a panel covers the office.
- **Interrupted calls and locked phones**: rejoins by itself when the phone is unlocked and returns to the same spot (10 minutes). "Try joining again" can no longer hang on a dead connection (this also affected computers).
- **Installable** on the home screen: manifest and icons.
- **Administration (all devices)**: "Floor manager" and floor access shared one label, so clicking the words "Floor manager" ticked floor access. Each box now has its own label.

## Checked

- 188 tests, typecheck, production build; `loadtest:building` with 50 people, 0 disconnects.
- Browser emulation at 375x812, 812x375, 932x430, 740x300 (phone browser with its address bar), 320x568, 768x1024, 1180x820 and 1440x900. Every panel opened at phone size.
- Local live server: join, chat between two people, short drop (reconnected in place), 35 s cut-off (rejoined in the same spot on unlock, one connection), server killed and restarted (clear message, then rejoined).
- Simulated two-finger walk and look, pool shot, dart throw.

## Not checked

- The Android switch to landscape itself: a desktop browser refuses it, so only its "did not turn" message was seen.
- A real iPhone or Android phone: on-screen keyboard, notch spacing, keep-screen-on, frame rate, heat, battery.
- Voice on a phone, Google sign-in on a phone, and sign-in from the installed app.
- `npm run stresstest` was not repeated for this branch.
