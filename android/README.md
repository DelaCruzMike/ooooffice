# The Android app

A small app that opens https://ooooffice.org full screen, sideways, in the phone's own Chrome (a "Trusted Web Activity"). There is no second version of the office in here: a website release reaches the app at once, without a new app release. An app release is only needed when something in this folder changes, or once a year when Google Play asks for a newer Android target.

Why not a web view: Google does not allow its sign-in inside one. Here the sign-in, the microphone and the settings are Chrome's.

- Name on Google Play for good: `org.ooooffice.app`.
- The only permission is the internet. Chrome asks for the microphone when somebody turns it on.
- `OfficeActivity` turns off one thing: the library's habit of closing the app with a crash when a page cannot load (no internet).

## Building

Nothing has to be installed. A push that touches `android/` runs `.github/workflows/android.yml`: it builds the app, checks its name, target and permissions, then opens it on a simulated phone and keeps the pictures. The office itself stays empty in those pictures: this simulated phone has no graphics chip and shows no 3D from any website (checked on 26 December 2026; the lobby was drawn correctly underneath). Use a real phone to judge the 3D. The result is under the run's Artifacts:

- `app-release.aab`: the bundle for Google Play. Signed only when the upload key is in the repository's secrets.
- `app-debug.apk`: to try on a phone directly. It shows Chrome's address bar, because the website only vouches for the Play version.

The version number is the run number, so every build can be uploaded.

## The upload key

`./make-upload-key.sh` makes it, once, on your own computer, and says which two GitHub secrets to add. Google keeps the real app signing key ("Play App Signing"); if the upload key is ever lost, Play Console can replace it. Never commit a key: this repository is public.

## Removing the address bar

The website has to vouch for the app in `public/.well-known/assetlinks.json`. It is empty until the app exists in Play Console. Then copy the SHA-256 fingerprint of the **app signing key** (Play Console, Test and release, App integrity; not the upload key's), fill it in and release the website:

    [{"relation":["delegate_permission/common.handle_all_urls"],
      "target":{"namespace":"android_app","package_name":"org.ooooffice.app",
                "sha256_cert_fingerprints":["AA:BB:…"]}}]

Phones look this up when the app is installed or updated, so reinstall it to see the change.

Store texts, pictures and form answers: `docs/play-store/`.
