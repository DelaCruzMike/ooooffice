# Voice reliability — November 17, 2026

Local implementation only. No commit, push, production deployment, migration, credential change, or protocol change was performed. Existing uncommitted badge and processor-initial-gain fixes were preserved. Protocol remains 6.

## Changes

- Extracted the voice lifecycle from src/network.ts into src/voice-session.ts. The existing network export delegates to it with the same authenticated API; tests inject a deterministic LiveKit substitute, without Supabase initialization or real credentials.
- Connection generations invalidate delayed credential fetches and transport setup after cancellation or a voice-zone change. Cancelled attempts cannot publish microphone tracks or restore connected state.
- Old room shutdown and server credential retirement complete before replacement credentials are requested. This prevents a late disconnect request from revoking a replacement session.
- Microphone work is serialized, with immediate updates to desired state. Release during capture stops unpublished tracks; release during publication unpublishes/stops the late track. Repeated enable requests do not create duplicate captures.
- Microphone toolbar toggling uses the latest requested state instead of a delayed rendered state.
- Old-room speaker events cannot overwrite current state. Incoming audio starts muted, and zone mismatch/muted-room transitions silence reception immediately.
- Device switches use a captured room, share the microphone operation queue, retain the previous selection on failure, expose an error, and permit retrying the same device.
- The prior AudioContext-before-processor fix and preconnection input-gain initialization remain intact.

Files changed in this pass: src/network.ts, src/voice-session.ts (new), src/App.tsx, tests/voice-session.test.ts (new). Other existing local modifications remain as documented in CONTINUATION-2026-11-17.md.

## Verification

- npm test: 91 passing, zero failures (79 prior tests plus 12 lifecycle regressions).
- Production build, including TypeScript: passed with /ooooffice/ base. Existing large lazy physics chunk warning remains.
- git diff --check: passed.
- Installed LiveKit declaration files inspected for createTracks, microphone publication/unpublication, and device-switch return values.
- Local browser preview at 127.0.0.1:5176 loaded; audio settings panel opened; captured error log empty. Screenshot: voice-reliability-settings.png. No microphone permission, sign-in, or live voice session was exercised by this browser check.
- Existing server transition tests ran in the full suite. Server privacy behavior was not changed in this patch.
- Raw logs: voice-reliability-2026-11-17/tests.txt and build.txt.

Commands:

    npm test
    npm run build -- --base=/ooooffice/ --outDir=/tmp/ooooffice-voice-reliability-dist
    git diff --check
    npm run dev -- --port 5176 --strictPort

The temporary preview server was stopped after the smoke check.

## Participating-user acceptance — outstanding

Use two authenticated approved accounts, ideally two computers with headsets. Both must run the patched frontend against a compatible approved test environment. The current public release does not contain this patch. Agree on a shared test build before testing; do not treat a local-preview session or the old public frontend as validation of these fixes. No shared test deployment has been created by this pass.

Record browser/OS, selected input/output, room/floor, exact steps, and who heard whom. Do not record conversations; short spoken counting phrases suffice.

1. Stand together with an open door; verify speech in both directions. Mute each user separately and confirm silence.
2. Put A inside an enclosed room and B just outside, stationary and close enough to hear when open. Close every entrance; B must stop hearing A and A must stop hearing B. Reopen and confirm recovery. Repeat with automatic closure, a room marked voice-muted, and multiple entrances where configured. A third participant is useful to also verify that two people inside can still converse while the outside listener cannot.
3. Rapidly toggle mic; hold/release V quickly during startup, then release while changing rooms. The final OFF/released state must remain silent. Check zero input gain and activation gate startup.
4. Switch microphone and output devices while connected and while muted; unplug/reconnect a device. Failed selection must show an error and allow retry. No old input may continue transmitting.
5. Move between lobby, cabin, IT and Social Media. Confirm old conversations disappear and new zones recover without overlapping speech. Include one user staying behind.
6. Disconnect/reconnect voice, interrupt network, and rejoin the office. A cancelled connection must not turn the microphone back on. Verify access revocation with an authorized administrator; check restricted audio ends.

These tests are still required: mocked tracks and timers cannot establish actual browser permission behavior, hardware switching, LiveKit audibility, token eviction timing, or end-to-end privacy. Extended resource-leak measurement also remains outstanding. Do not report audio acceptance complete until these observations are recorded.
