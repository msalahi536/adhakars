# Architecture Decisions

- Beta Hifz records attempts once; third clean lesson credits lines, page reviews need one. Results show mastery, hesitations and drift apart from self-marks. Ranges share a mic and cached models/keys. Quran voice memoizes Madani pages, reserves lesson-sized heading rows for Basmala, and mutates highlights directly. Search delegates stopping/confidence to engine sessions and meters their streams; all mics stop on exit.
- Daily editor uses encrypted, server-verified sessions; dated snapshots override only their UTC day with rotation fallback. Browsing reuses Quran/hadith clients with cancellable updates, preserving widget contracts.
- Recite with a Sheikh (`src/components/hifz/SheikhMode.tsx`, rules in `sheikh-rules.ts`) alternates qari and student ayat ("take turns") or has the student repeat each ayah; a turn ends a moment after the last word (or after a long pause), a mistake replays the qari once and retries, and long silence pauses instead of failing.
- Hifz qari playback uses cancellable generation tokens and settled segment waits; stage changes invalidate playback before mic startup so repeat loops cannot restart audio after a stop.
- Hifz stays free with runtime-independent notices. Component replay/mic/echo/drills preserve layouts; tips never grade memory. Reports require adult consent, owner RLS and private deletable ZIPs.

- Hifz dialogs portal above navigation; practice uses engine exports and Quran-source ranges/names. Sleep previews save device-only passages for unrecorded recall.

- Hifz setup caches automatic pace candidates per plan when time selection opens, ranks engine finish dates within distinct increasing time-choice paces, and keeps custom overrides in a bottom sheet; the selected summary reflects an active finish-date target with any engine time-limit warning. Immediate-goal and whole-Quran comparisons use the same chosen pace and engine with scope-only index ranges, excluding known pages and preserving selected-surah order before the remaining Quran.
- Hifz home and plan finish summaries share selectedFinishEstimate with the saved daily-minute budget; time-limit warnings compare displayed month/year so realistic dates never contradict or repeat themselves.

- Hifz known-surah and starting-order choices render one shared setup dialog with independent selections; pure tested surah-order helpers preserve tap order and handle reordering before saving to the engine, keeping review and learning goals separate.

- Hifz setup popups share a pointer-captured drag handle that moves only the dialog and dismisses via its controlled state; outside taps retain Radix dismissal, and advanced review choices use the shared Checkbox for reliable touch targets.

- Recitation meters share six frequency bands and one smoothing mapper for live spectra and decoded device envelopes, so lines follow actual tone.

- Personal appearance is manual and device-only, with independent phase defaults and page overrides in local storage and compressed photos in IndexedDB; no remote photo analysis is permitted.
- The appearance popup uses a fixed, non-interactive and non-scrollable home-screen composition with real adhkar data and shared palette tokens, so draft edits preview immediately without affecting progress or the saved theme.
- Personal palettes map editable roles onto shared semantic tokens with scoped priority over legacy preset CSS; clearing tracked personal tokens restores standard presets without changing their designs.

- Homepage and download share images use one CDN homepage capture in their leaf heads, never root, so other pages cannot inherit stale artwork.

- Main Settings and the Adhan Settings calculation popup use shared prayer settings, so location, Salah times, alerts, and widgets stay aligned.
- Salah's no-location countdown is display-only state, never prayer slots or notification input; the main content owns scrolling and setup cards cannot shrink, so location controls remain accessible.

- Native prayer widgets fetch their selected source directly; the bridge passes only location, source, calculation method and Asr school from shared prayer settings on changes, with no prayer-time handoff.
- JAKIM uses Waktu Solat monthly GPS-zone timetables with cached days and preserved Unix timestamps; no fallback to Aladhan is permitted for official times, so alerts remain exact across timezones.

- Website branding and installable home-screen icons use CDN asset pointers derived from the same supplied logo; the favicon remains a downscaled public file so browser icon discovery works.
- Homepage sections use native fragment links inside the shared marketing shell so navigation remains accessible and smoothly scrolls without client state.
- Homepage download content groups its actions with the copy and reuses the actual app-screen mockup, so the section stays coherent without fabricated screens.
- Legal copy (privacy, terms) lives only in `src/data/legal.ts`; the website and in-app legal screens both render from it.
- Scheduled notifications beyond basic reminders (prayer-based adhkar, Sunnah, period) live in `src/lib/smart-notifications.ts` and are rescheduled on every app open, because local notifications can only be planned a few days ahead.
- Adhan notifications have no master switch: each prayer is enabled independently and opens a reciter picker with native audio previews on the Salah page.
- Real prayer alerts derive native enabled prayers from Salah settings, preserve valid schedules on fetch failure, and re-arm on app resume; tests bypass these checks.
- Android prayer location uses `navigator.geolocation`, persists the fix for offline use, and every adhan schedule derives from the selected prayer source for that saved coordinate.
- More keeps its feature tools first; detailed consistency and lifetime statistics open from one compact summary so they never obscure feature discovery.

- The new design (design_v2) has a launch screen (`NewLaunch.tsx`) and a once-per-device first-launch onboarding (`NewOnboarding.tsx`, `husn:onboarded`): Welcome with Terms/Privacy agreement, a real on-device recite step feeding today's tajweed tally, name, Salah setup (location or typed city, adhan on/off; it claims the one-time Salah location/adhan questions). The classic app still has no onboarding. Release notices use a versioned acknowledgment and bounded release window without resetting appearance or progress.
- Adhan consent is asked once (persisted) on the first location-less Salah visit or first notification grant, before location; "Yes" enables all prayers then asks location.
- Salah owns the once-per-install automatic location request; app launch, Settings entry, and widget synchronization only read saved coordinates so permissions never stack on launch.
- Explicit rating actions synchronously open the store review page, not the native review popup, which Apple can silently suppress.

- Preset day palettes are scoped to the morning visual phase, never a route alone; evening maps all shared surfaces and text roles to its own palette so Settings, tools and reading screens cannot inherit day colors.
- The Quran tab reads Quran Foundation content through the same-origin proxy `/api/qf` (`src/routes/api/qf.$.ts`). The offline mushaf comes only from QF Content Sync (`syncMushaf` in `src/lib/recite/offline.ts`: quran_core:1, mushafs:1, mushafs:5, translations:20 joined into 604 pages, re-checked at least weekly with sync tokens). Every other API response is a cache of at most 7 days (an older copy is used only offline); word meanings/audio paths are per page from the API; QPC page fonts are kept. Never save regular API responses as a permanent offline copy (QF terms).
- Quran playback uses one app-wide store outside routes so recitation survives page changes; repeat restarts manually, not audio.loop.
- Quran reading mode is an in-app body-portaled overlay, never the browser/native fullscreen API, which broke the reader.
- mp3quran.net only adds reciters Quran.com lacks (audio + verse timings); Quran text stays from Quran.com.
- Zakat rulings live only in `src/lib/zakat/rules.ts` and pure `calculate.ts` (integer cents, tested); data stays on device; evidence text is left for the owner to fill.
- AI search returns only references (verse keys, hadith ids); text comes from the source API.
- Read subdirectory AGENTS.md files before editing there.
- App AI uses the owner's GEMINI_API_KEY via `src/lib/gemini.server.ts`, by request.

- Open-source notices live only in `src/data/licenses.ts`.
- Every local-notification scheduler plans only a few days ahead, and `src/lib/notification-budget.ts` trims the furthest-away pending notifications (never prayer alerts) so iOS's 64-pending limit is never hit.
- Tajweed coloring parses Quran.com word tajweed markup through pure `src/lib/tajweed-rules.ts` (never raw HTML) and appears only where full text is meant to be read.
- Arabic Companion v2 is a pure engine in `src/lib/arabic/` (entry `index.ts`, see its README): 30 reading lessons and a 60-day word plan built from our own Quran word list (`src/data/arabic/`), "say it" checking on the hifz recitation model, FSRS reviews from `src/lib/hifz/fsrs.ts`, state in `arabic_state_v2`. Screens only call the engine. Letter/syllable audio is recorded files only (listed in `src/data/arabic/audio.json`), never text-to-speech; listening drills fall back to speaking drills until a clip exists.
- Retired Hifz cleanup in the shared notification startup removes only `hifz:` storage keys and reserved Hifz alert IDs, so all other progress and schedules survive removal.
- Fresh Hifz uses independent `quran-recitation:v1` device storage and Quran.com page/line data with QPC v2 fonts, never retired scheduling data. Uploaded `components/mushaf` components and `public/mushaf` artwork stay immutable; route-only integration uses their provider tokens and shared visual-phase settings (lavender maps to twilight, dark-red to darkred). Unsupported mushaf editions stay disabled rather than relabeling Madani data.
- Hifz page gestures share pure tap/swipe/boundary rules with axis-locked dragging; adjacent query/font caches support animated turns, and page-container revealed-word exceptions keep marking and strip actions separate without modifying supplied components.
- Hifz mushaf rendering waits for its matching page font and fits all lines with one measured size; tajweed uses word-level indicators in QCF mode, preserving glyphs without claiming unverified character-to-glyph mappings.

- Hifz feedback batches mistakes with a 1500ms cooldown. Gesture-unlocked Web Audio plays supplied CDN sounds on live updates, independently of haptic cancellation; never replace qari audio or add visual fallback.
- Quran v2 preserves gates/AI/assets. Ref-backed DOM painting owns casual live classes and replays on mounts. Stable-page retargets and confirmed resets reuse the mic, fencing stale updates. Prepends preserve offsets; RTL pages span 1–604; jumps need consent.
- Live checking (`src/lib/hifz-ai/tracker.ts`): words are judged once, after the reciter has moved past them; re-reads/redos rewind the highlight to where the reciter is; nothing recited (or only breath sounds) means no mistakes; isti'adha/basmala before and آمين after Al-Fatiha are cut out; added words come as `result.extras` with `kind: "extra"`. Only an `in_progress` word is the reader's current word (never infer the next word during a breath). `result.times` are frame-accurate; replay clips (`clipFor`) are just the word. Screens never re-judge words. Simulator + real-audio bench live outside the repo. Optional strict harakat (`strictHarakat`) flags a wrong harakah/vowel length (Hafs) only when every letter of the word was heard (a held letter or glide may be set aside) and the model is sure; a word's last letter is judged inside an ayah, never at its end; words carry `issue`. The recognizer auto-gains quiet phone mics to the model's training loudness. Engine changes are verified on a whole-Quran sweep (real recognizer output, every mistake type) kept outside the repo.
- Hifz program screens stay outside `src/lib/hifz/`, calling its engine. `/app/hifz` renders `<Outlet />` for `/app/hifz/recite`; `hifz_state_v1` and reminder IDs 910000/911000 avoid retired cleanup.
- Quran player repeats (`src/lib/player-loops.ts`, pure and tested): verse loop (`repeatVerse`), each ayah N times (`setAyahRepeat`/`cycleAyahRepeat`: 1, 3, 5, 7, 10) and an ayah range (`setRange`) are enforced on every frame and on timeupdate (which keeps running on a locked iPhone) and once more when the audio ends; a range or verse loop clears when the surah changes.
- Offline: `public/sw.js` (registered from `__root` on sahihaladhkar.com only) keeps each visited page network-first with its last good copy, and the app's own static files cache-first (trimmed). It never stores other sites' responses or server-function calls; iOS app builds need App-Bound Domains before WKWebView runs service workers.
- Recitation review (`rescheduleMistakesReview`, id 883001) is one evening reminder while saved mistakes exist, scheduled only when notifications are already allowed; Hifz reminders are re-planned on app open from the last built text (`refreshHifzRemindersFromCache`).
