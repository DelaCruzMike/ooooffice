# The Android app

A small app that opens https://ooooffice.org full screen, sideways, in the phone's own Chrome (a "Trusted Web Activity"). There is no second version of the office in here: a website release reaches the app at once, without a new app release.

People get it from **https://ooooffice.org/app** (`public/app.html`), free and without a store (user's decision, 26 December 2026). That page offers two ways on Android: Chrome's own "Install", which needs nothing from this folder, and the installation file `ooooffice.apk`, which is this app.

Why not a web view: Google does not allow its sign-in inside one. Here the sign-in, the microphone and the settings are Chrome's.

- Name for good: `org.ooooffice.app`. The only permission is the internet; Chrome asks for the microphone when somebody turns it on.
- `OfficeActivity` tells the website the app's number (`?app=1`), and turns off the library's habit of closing the app with a crash when a page cannot load.

## Changing it

1. Change something here and **raise the number in `version.txt`**.
2. A push runs `.github/workflows/android.yml`: it builds the app with a throwaway key, checks its name, target and permissions, and opens it on a simulated phone (pictures under the run's Artifacts). It publishes nothing. The office itself stays empty in those pictures: this simulated phone has no graphics chip and shows no 3D (checked on 26 December 2026; the lobby was drawn correctly underneath). Use a real phone to judge the 3D.
3. The next website release (`pages.yml`) builds it with the real key and puts it on the website. `add-to-website.sh` does the three things that belong together: the file, its number in `version.json`, and the key's fingerprint in `.well-known/assetlinks.json` (without that Chrome shows an address bar).
4. People with an older app get a message with a download button.

While the number stays the same, a release takes the file that is already on the website, so ordinary releases do not wait for the Android tools.

## The key

`./make-signing-key.sh` makes it, once, on the owner's own computer, and hands over the two GitHub secrets `ANDROID_KEY` and `ANDROID_KEY_PASSWORD` ready to paste. Until they are there, releases have no installation file and the page does not mention one.

Never commit it: this repository is public. Keep the folder: Android only accepts an update signed with the same key. If it is ever lost, everybody has to remove the app and install the new one (nothing is lost by that; accounts are on the server).

## From 2027

Google will ask for every Android app, in every country, who made it, also outside Google Play. The free "limited distribution" account covers up to 50 phones and asks for no ID or fee, but Google means it for students and hobbyists, so check then whether a company team fits; the full account costs US$25. [Limited distribution](https://developer.android.com/developer-verification/guides/limited-distribution), [timeline](https://developer.android.com/developer-verification), [questions](https://developer.android.com/developer-verification/guides/faq). Chrome's own "Install" should not be affected (Google makes that app itself; not confirmed by those pages).

Google Play is parked, not thrown away: texts, pictures and form answers are in `docs/play-store/`.
