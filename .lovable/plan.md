# Public Tajweed beta

## What testers will see
- A public `/tajweed` link with a warm first-visit consent form, full name, optional teacher, under-18 guardian confirmation, and a returning-tester profile chip.
- A searchable Arabic/English surah picker, then the existing Mushaf reader with only recitation controls. Strict checking is fixed and its level picker is hidden.
- Automatic background saving after each take, a small saving/saved indicator, offline retry, and a gentle end-of-take summary without scores.
- Optional “I said this right” actions for red, unsure and gold marks, plus teacher notes and marked-word labels when reviewed.

## Data and privacy
- Add `beta_testers`, `beta_sessions`, and `beta_disputes`; group takes by `sitting_id` and store teacher review labels/notes with each session.
- Create a private `beta-recordings` bucket and save ZIPs at `{tester_id}/{date}/{session_id}.zip`.
- Issue each device a random tester credential, stored only as a hash in the backend. Server endpoints verify it before reading or writing that tester’s data; clients cannot list other testers or download recordings.
- Queue failed uploads in IndexedDB and retry on reconnect or the next visit. Uploads never block the microphone or navigation.

## Integration
- Add optional Tajweed-beta behavior to the existing reader and mistakes sheet while leaving all current routes and defaults unchanged.
- Reuse `debugZip`/`debugDocument` and capture update history on this route regardless of the hidden debug setting.
- Do not edit `src/lib/hifz-ai/`, the voice hook, replay playback, or unrelated pages.

## Verification
- Test consent validation, Strict-only startup, surah selection, take upload metadata, dispute ownership, offline queue behavior, teacher-note visibility, and route isolation.
- Run focused tests and browser checks on phone and desktop; real microphone recognition and physical-device background upload behavior will be called out if not verifiable here.
