# Google Play: what to fill in

**Parked on 26 December 2026:** the user wants the app to stay free, so people get it from ooooffice.org/app (see `android/README.md`). This is ready for the day that changes. Two things would be different then: build the bundle with `gradle :app:bundleRelease`, and give Google Play the key we already use, or the apps people have cannot be updated from there.

Everything the Play Console asks for, ready to copy. The rules were checked on 26 December 2026; links are at the bottom.

## Order of work

1. In Cloudflare, Compute, Email Service, Email Routing: make `support@ooooffice.org` forward to a mailbox somebody reads. First, because Google sends a code to it in step 2, and because the privacy policy, terms and account-deletion page name it.
2. Open a **personal** Play Console account (US$25 once). See "The account" below.
3. Release the website and server with account deletion, reporting and the written pages (database script first).
4. Build `app-release.aab`, signed with the existing key.
5. Create the app in Play Console and upload `app-release.aab` to **Internal testing**. Up to 100 people can install it from Google Play within minutes, before any review of the listing.
6. If Google signs with another key than ours, add its fingerprint to `assetlinks.json` (`android/add-to-website.sh`). The address bar disappears.
7. Fill in the listing and forms below. A new personal account also needs a closed test with 12 people for 14 days in a row.
8. Apply for production.

## The account

**Decided on 26 December 2026: personal.**

| | Personal | Organization |
|---|---|---|
| Shown on Google Play | Developer name (free to choose, can be changed: "Ooooffice"), and the owner's legal name, country and developer email | Developer name, and the company's legal name, address, email and phone |
| Needed | Government ID, a card that is not prepaid, and a real Android phone (Android 10 or newer) for a check in the Play Console app | D-U-N-S number (free, can take 30 days or more), company documents, website and phone |
| Before the public release | Closed test: 12 people, 14 days in a row | Not needed, say Google's community guides |

Developer email, shown to everyone: `support@ooooffice.org`, not a private address. The full home address is only shown for apps that earn money. The app can be transferred to another account later.

## Listing

**App name** (30 at most)

    Ooooffice: virtual office

**Short description** (80 at most)

    Walk around your team's virtual office. Talk, meet and take a break together.

**Full description** (4,000 at most)

    Ooooffice is a building your team shares, wherever everyone lives. Walk in, sit down at your desk, and the people around you are really there.

    TALK LIKE YOU ARE IN THE SAME ROOM
    • Walk up to somebody and start talking. Voices get softer with distance.
    • Close the door of a meeting room and only the people inside hear you.
    • Send a message to everyone in the room you are in.

    A PLACE THAT FEELS LIKE YOURS
    • Five floors with work rooms, meeting rooms, an auditorium, a pantry and quiet corners.
    • Make your own character: hair, clothes, colours and accessories.
    • See who is available, busy or away.

    TAKE A BREAK TOGETHER
    • Eight-ball, bowling, darts, chess and Connect Four, with your colleagues.
    • Wave, dance, or just sit by the window for a minute.

    MADE FOR WORK
    • Your company decides who comes in and which floors they can visit.
    • Managers hand out and follow tasks on a shared task board.
    • Calls are not recorded. Chat is only kept when somebody reports a message.

    Look around the lobby without an account. To go upstairs, log in with the Google account your company approved.

    Ooooffice needs an internet connection and is played sideways.

**Category:** Business. **Tags:** Business, Communication. **Email:** support@ooooffice.org. **Website:** https://ooooffice.org

**Pictures** (in this folder): `icon-512.png`, `feature-graphic.jpg`, `phone-1` to `phone-6`. They show the real office with made-up tasks and no real people. They name Creator Support PH OPC, as the office itself does.

## App content forms

**Privacy policy:** https://ooooffice.org/privacy.html

**Ads:** none. **News, health, finance, government:** no. **Target audience:** 18 and over.

**App access:** "All or some functionality is restricted". Give Google a test account, because the floors upstairs need a company login:

1. Make a new Google account only for this, without two-step verification and without a recovery phone that would ask for codes.
2. Approve it in the office as an ordinary **Member** with one floor and no task board. Never one with access to real work.
3. Instructions to paste: *"The lobby opens without an account. To see the rest: tap Log in, choose Creator Support PH OPC, then Continue with Google with the account below. In the lobby, walk to the elevator at the back and choose a floor. To report or hide somebody: People, then Report or Hide, or the flag beside a chat message. To delete the account: Settings, at the bottom. The office server may need up to a minute to wake up on the first login."*

**Account deletion:** yes, in the app and at https://ooooffice.org/delete-account.html

**Data safety**

| Data | Collected | Shared | Only passing through | Needed or optional | Why |
|---|---|---|---|---|---|
| Name | Yes | No | No | Needed | App functionality, account management |
| Email address | Yes | No | No | Needed | App functionality, account management |
| User IDs | Yes | No | No | Needed | App functionality, account management |
| Other in-app messages | Yes | No | No (a reported message is kept 90 days) | Optional | App functionality, security |
| Voice or sound recordings | Yes | No | Yes (live voice, never recorded) | Optional | App functionality |
| Other user-generated content (character, tasks, reports) | Yes | No | No | Optional | App functionality, security |
| Other actions (where the character is, games) | Yes | No | Yes | Needed | App functionality |

Everything is encrypted on the way: yes. People can ask for deletion: yes. Location, contacts, photos, advertising ID: not collected. The companies that run parts of the service for us are service providers, which Google does not count as sharing.

**Content rating:** category Communication. People can talk to each other: yes. People can share what they make: yes. Reporting and blocking: yes. Shares location: no. Purchases: no. Violence, sex, drugs, gambling: none.

## Google's rules

- [Create an account](https://support.google.com/googleplay/android-developer/answer/6112435), [account types](https://support.google.com/android-developer-console/answer/16641046), [what Google asks for and shows](https://support.google.com/googleplay/android-developer/answer/13628312), [phone check](https://support.google.com/googleplay/android-developer/answer/14316361)
- [12 testers for 14 days](https://support.google.com/googleplay/android-developer/answer/14151465), [testing tracks](https://support.google.com/googleplay/android-developer/answer/9845334)
- [Android version to target](https://support.google.com/googleplay/android-developer/answer/11926878)
- [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111), [chat and other user content](https://support.google.com/googleplay/android-developer/answer/9876937)
- [Login details for the reviewer](https://support.google.com/googleplay/android-developer/answer/15748846)
