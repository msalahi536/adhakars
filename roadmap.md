# Roadmap
- [x] Hidden Salah presentation checked at five phone/desktop sizes with real-state fixtures, mute, timeline, calculation, adhkar, row bells, visible permission denial, dark and public fallback. Twelve regression tests pass; physical-phone alerts remain untested.
- [ ] Clarify the uploaded Salah brief ending after Fajr; retain the existing expanded timeline for Month meanwhile.
- [x] Add hidden Now playing and authentic Follow along through the shared mini/Hub Listen entry. Browser verifies real audio, picker/verse-only sync, repeat/range/sleep controls, bookmarks, queue, existing mushaf navigation, 40%-height following with 4-second manual-scroll recovery, swipe/chevron close, reduced motion, phone/desktop geometry and unchanged public Quran. Twenty-two existing new-design tests and build pass; protected reader/player files unchanged. Physical-phone playback and the native Share dialog remain untested.
- [x] Update new-design bar, saved Mistakes sheet and Memorize switch only; Mushaf rendering unchanged.
- [x] Browser checked empty/grouped review, 99+ red badge, saved-word Qari including controlled word/ayah page mismatch, ayah jumps, cross-surah practice consent, confirmed clearing, memory concealment, Night white sheets and legacy preservation. Thirty existing tests pass; physical-phone recording not checked.
- [x] Mushaf text quality in the new-design reader: the Mushaf sheet's Style row (above Theme) offers Smooth (default) and Printed, saved per device in design_v2:mushaf-style; Smooth renders each line as one continuous run of word.text in KFGQPC Uthmanic Script Hafs with text-align/text-align-last justify, centered short lines, the ۝ ayah sign as text with Arabic-Indic digits in the theme's muted gold and inks #1F1A12/#111827/#ECE6D8; Printed keeps the QPC page fonts but renders each line as one centered run, never space-between; both keep per-word highlighting, live marks, hide bars and tap-to-peek. Pages 1, 2, 293 and 562 checked in both styles, Paper and Night at 390x844 (no clipped words, real uthmani text, calligraphic SurahBanner, 7 tajweed groups coloured, sheet persists across reload); 60 design-v2/quran-v2 tests pass and the fitting override now targets the real q2-page-body class.
- [x] Add the hidden Quran Hub header's second line: today's recitation caption from useTajweedToday().verses ("N verses recited today", singular for 1, "Begin today's recitation" at 0) in Mulish500/15px #6B7280 at x20, baseline 22px below the "Quran" baseline, avatar still centered 346/101 like Home and the Continue card 22px below the caption baseline. Phone/desktop/dark, short-screen, playback, persistence, Home and public Quran preservation checked.
- [x] Share one hidden Home/Quran PageHeader: title/subtitle baselines103/131, profile avatar center346/101, initial/person fallback, pressed Settings action and aligned content start verified. Public headers unchanged; eleven regressions and build pass, review clean.
- [x] Align the50px shared mini with the list container and36px portrait; five phone/desktop/landscape sizes verify exact edges,8px dock gap,66px list clearance and last-row reach. Real portrait, next/pause/play, four-tab persistence, dark mode and non-scrolling corner clip verified. Nothing published.
- [x] Finalize only solid 36px search, pressed Resume pill, 26px collection chips and skinny mini (44px content + 3px progress). Browser verifies exact portrait/control/text geometry, real Mishary photo, sage/slate gradient, 8px dock gap, final-surah clearance at phone/desktop/landscape sizes, next/pause/play, persistence, search/chip switching, dark mode and public preservation. Nine regressions pass, review clean and build OK. Nothing published.
- [x] Apply exact compact Hub/mini shadows and 14px corners (12px tiles); the list scrolls internally to the navbar top with a 24px theme-aware fade and 80px visible-player clearance. Four normal sizes and short portrait/landscape checks verify final-surah reach, exact 8px mini gap, collections, long press, playback, persistence and public Quran preservation. Review’s short-height collapse was fixed with an independently scrolling upper panel; nine regressions pass. Nothing published.
- [x] Match Quran Hub written 390pt measurements, clean rows and separate chips; 50% reference overlay reviewed, main text baselines within 1px, phone/desktop scaling, dark mode, search, tap Read, long-press actions and real playback checked. Navbar, mini player, public Quran and progress logic unchanged. Nine regression tests pass, review clean and build OK; written measurements take precedence over differing artwork and real history stays source-derived. Nothing published.
- [x] Hidden Quran Hub uses real history, four modes, English/Arabic/number/juz search, revelation filters, 114 surahs, 30 authentic juz starts, bookmarks and 604 pages; row action sheets support long press, outside dismissal and swipe down. Phone/desktop/dark layouts and public Quran preservation checked.
- [x] Persistent mini player verified with real saved-reciter audio, pause/resume/next ayah, all four tab changes, reader controls, swipe-stop and final-row clearance. Exact saved-verse, shared-page An-Nas, juz, bookmark, page-grid and Hifz destinations pass; cancellation and same-surah ayah seeking tests cover the review fixes. Fourteen tests and build pass; protected modules unchanged from the incoming sky-tone merge. Physical-phone microphone use remains untested. Nothing published.
- [x] Shared hidden dock stays mounted across all four routes with a 420ms sliding pill and reflow, color fades and press feedback; browser checks cover all tabs, back, deep links, reduced motion, phone/desktop bounds and unchanged public navigation. Seven tests and build pass; review’s stale missing-import finding was already fixed. Nothing published.
- [x] Match hidden Home greeting/score/subtitle typography and positions at 390px; verify loaded Mulish on all text, proportional phone/desktop sizing, 200px fan with 4px right clearance, 28px card gap and dark readability. Shared Home files unchanged.
- [x] Finalize the fan’s second alignment target (owner chose original proportions): awaiting the owner’s choice between original proportions (currently used, Makhraj aligns with the digits) and vertically stretching the fan to reach the subtitle baseline too.
- [x] Verify hidden Home shared TajweedFan, loaded Mulish, soft glass, gauge and navigation: phone/desktop no-overflow, light/dark, real empty score and public Morning checked; five demo tests pass and review clean. Shared home modules and progress logic unchanged. Nothing published.
- [x] Verify hidden Home device-only demo samples, persistence/on-off, unchanged real progress storage and public Morning, muted empty score, five visible bars, hidden zero streak and reminder bell. Nine focused tests pass; phone/desktop no-scroll, dark display and reminder destination checked; independent review clean. Nothing published.
- [x] Build device-gated sky Home with existing data, preserved public Morning entry, unchanged HomeSky, isolated four-tab dock and Smart recite launch. Both ten-tap directions, URL opt-in, persisted gate, Hifz entry, saved page 562, mic consent, 375x812/390x844 no-scroll and dark/desktop checked; 13 existing regressions pass. Home helper deliberately only reads v2 history as supplied; legacy reader history remains out of scope. Existing beta gestures still share version taps. Physical-phone recitation not tested.
- [x] Redesign the `/teacher` session view: take picker (newest first) with a single full-recording player (play/pause, scrubber, 0.75/1/1.25×), always-visible colour legend, plain coloured ayāt, one "What the app marked, and why" list with ✓ Right / ✗ Wrong chips, one autosaved notes box and per-take Done; review queue, per-word/per-ayah play buttons, missed-mistake picker and per-take ZIP links removed. Marked words are red / gold / blue highlighter chips with dark-mode variants, grey replaced by blue everywhere, and the `/tajweed` checker download indicator sits at the bottom of the screen. 8 focused tests pass, typecheck clean, phone and desktop browser checks done; practice records removed.
- [x] Build `/teacher` with server-only password sessions, student/sitting filters, private ZIP review, word/ayah playback, instant labels, Done feedback, date-ranged training export and agreement statistics. Real student upload and controlled marked-result browser checks covered dispute priority, every label mode, recording playback, export contents and student readback at phone/desktop sizes; all six private functions reject invalid tokens, 20 focused tests pass, and verification data was removed. Recognition engine and other pages unchanged; physical-phone playback remains a device check.
- [x] Build public `/tajweed` tester consent, searchable surah selection and route-isolated Strict Mushaf recitation without changing either hidden beta flag.
- [x] Add private tester/session/dispute storage, automatic offline-queued owner-bound ZIP uploads, summaries, teacher-note readback and profile renaming.
- [x] Verify real recorded browser takes, offline retry, disputes, notes, cross-surah ranges, leave-and-save, ownership isolation, ordinary reader layout restoration and phone/desktop layouts; 33 focused tests pass. Physical-phone browser termination during active recording remains device-dependent.
- [x] Restore Morning Adhkar at /app and the pre-dashboard navigation without resetting progress; phone view and Morning/Evening navigation verified, six adhkar tests pass.
- [x] Replace navbar visuals with supplied icons/milky capsule using existing TanStack links; apply milky home glass and baseline prayer countdown. Spare height spreads across four gaps, with goals 22–23px above nav on 740/800/852px phones and desktop. All five tabs, real saved-location countdown, goal persistence, overlay and Midnight screenshots checked; three goal tests pass. Source artwork/numeric specifications differ, so universal 2px overlay matching is not claimed.
- [x] Apply Home frost, exact 390px measurements, system sans, updated icons and dev-only reference overlay. At 390×800: prayer 175/71px, tiles 263/66px, verse 346/129px, goals 127px, navbar 58px; phone/desktop and Midnight checked, no scrolling, verse text fully contained, overlay loads only with ref=1, three goal tests and controls pass. Prior reference artwork differs from the numeric brief, so a universal 2px image match is not claimed.
- [x] Polish Home: logo removed without shifting header, Crimson Pro replaces Cormorant, goals shortened/faded. Phone heights 645/667/740/800/852 and desktop checked: no scrolling or clipped verse, all goals clear navigation by at least 16px; existing three goal tests pass and page behavior preserved.
- [x] Restyle only Home visuals to the supplied foggy sunrise/glass reference; existing assets/data/navigation preserved. Prayer card starts at 184px, sun remains visible, Arabic fits at 22px on 400px phone, all goals scroll above navigation; phone/desktop/dark screenshots checked, goal persistence and three tests pass.
- [x] Add engine-driven live madd hold meter and short-madd mistake label. Controlled hold data in the real reader verified phone/desktop anchoring, capped progress, completion, short-hold dismissal and null hiding; 23 focused tests pass. Real microphone hold timing remains unverified; engine unchanged.
- [x] Raise feedback to 98% peak with overlap-safe gain; temporary iOS speaker/mixing and Android full media-volume routing packaged for native rebuilds. Browser recording verified mistake/skip playback and session restoration; 25 focused tests pass. Safari cannot force speaker/hardware volume or bypass silent mode. Native compilation and physical-device checks require the release build outside this sandbox; qari playback/layouts unchanged.
- [x] Replace all 31 active recitations with calmer source-based mastering: soften piercing upper mids and sharp highs more, use gentler compression, retain -18 LUFS overall volume. All 48 assignments/files and card playback verified; three tests pass, no clipping. Subjective listening remains for the owner.
- [x] Master all 31 active adhkar recordings with gentle bass/harshness reduction, de-essing and compression; all 48 assignments use enhanced files, originals preserved. All files delivered and Ayatul Kursi playback verified; eight tests pass, loudness -18 LUFS, no clipping. Subjective listening and physical-phone background playback not verified.
- [x] Remove the navbar veil seam and tighten daily-card/dot spacing; morning/evening cards are 20px taller at 402px width, dots end exactly above the navbar, and scrolled Quran is clipped at the navbar top. Verified at 402×874, 402×645 and 393×813; preview build OK.
- [x] Extend rapid-tap skipping to forward adhkar navigation; browser verified three taps reach 4/23 immediately without delayed jumps, back returns 1/23; six focused tests pass.
- [x] Soften audio peaks, taper side bars and ease down on pause; actual playback checked at phone size, all 17 bars settle flat with a 600ms transition, preview build OK.
- [x] Make divider lines consistent on all adhkar cards, remove adhkar mini-player artwork, and center adhkar play icons; 26 divider pairs across morning cards checked, three player icon centers verified, phone screenshots checked.
- [x] Refine card audio bars with uniform shade and varied sound-driven peaks; actual playback moves all 17 bars, reaches 84% height, and pause flattens all bars. Two tests pass.
- [x] Remove waveform bars only from the minimized adhkar audio popup shown in the reference; screenshot checked and pause verified, Quran player bars and controls preserved.
- [x] Restore uniform mistake styling for wrong/skipped/added atKey, keep added rows, and remove personal replay controls while retaining the replay module. Controlled browser marks and populated Mistakes sheet verified; pending hides without glow; AI engine/current-word rule unchanged. 38 focused tests pass. Physical-phone recitation remains unverified.
- [x] Fix all 17 adhkar waveform bars with playback-gated shared-band interpolation; actual audio in phone-sized browser moves every bar, pause returns all to a static inactive state. Playing/paused screenshots checked.
- [x] Shrink adhkar heading arrows to 28px and number pill to 72×28px; restore the shared bottom dot swiper. Phone screenshots compared with reference; arrow and keyboard selector navigation verified, morning/evening dots visible, build OK.
- [x] Add confirmed Quran v2 mistake resets in Mistakes and active-mic more menu; discard old recording, fence stale callbacks and keep the same live track with fresh tracking. Cancel/confirm and fresh updates verified; reset lifecycle test passes.
- [x] Repair live highlights with immediate ref-backed DOM painting, memoized pages, mounted-word replay, word-aware split-ayah containment and stable viewing-page mic retargets. Every word on pages 1/562/593 painted within 500ms of controlled results; real recorded Al-Fatiha/Al-Mulk/Al-Ghashiyah input visibly lit eight words each with mic active, and reset retained listening. Prepend replay and viewing-page ranges verified; scrolling regression passes. Physical-phone latency and uninterrupted speech during the brief checker restart remain unverified; AI engine unchanged.
- [x] Enable two-way Quran v2 scrolling with previous/next opening pages, two-page prepends and element-offset restoration through font/content changes. Browser verified 3:1→2:285–286, Al-Ghashiyah→Al-A'la, Al-Fatiha→Al-Baqarah, repeated earlier-page loading, 50→49 swipes and 2→1 boundary. Position drift stayed below 1px in mushaf/translation checks; 18 tests and preview build pass. Header/dominant-page tracking retained; actual-phone microphone remains unverified. Protected files untouched.
- [x] Restore adult-confirmed private reports in Quran v2 mistakes and existing Hifz results through shared restored modules; real Quran recording sent after 18+ confirmation, owner readback succeeded and UI deletion left zero files/rows. Private bucket and restoration migration applied. Hifz full lesson and physical-phone behavior remain unverified.
- [x] Restore seven-tap-only Settings debug toggle and local recording/raw-output/timing ZIP exports in both result screens; real Quran ZIP contained recording, 68 raw-output timings and 24 callback updates. Hifz captures reuse its current mic without engine edits. 35 targeted regressions passed; preview build OK.
- [x] Restore all six exact backup debug/hifz Al-Ikhlas recordings/diagnostics/README entries; byte-for-byte comparison passed. Protected engines and voice hook untouched.
- [x] Restore hidden-word timing, selected/top-visible/live reading titles, occupied-row-safe headings and shared Arabic/number/English search. Fetch previous/current verse memberships to preserve page-assigned endings, deduplicate and order ayahs. Five requested pages and controlled live statuses checked in preview; 15 regression tests pass. AI engine and voice hook untouched; physical microphone unverified.
- [x] Fix scrolled-page mic ranges and exact confirmed destinations; remove untouched-popup timed jumps and guard Follow the imam against stale/out-of-order locations. Controlled browser locations verify scrolled page 51 ranges, no same-page prompt, untouched popup stays on 51 and confirmed jump stays on 604; actual imam recognition remains phone-unverified.
- [x] Strengthen current/done tint and short transitions without changing the AI engine or voice hook. Saved Aa swipe mode verified 50→51→50 in all three layouts, reload persistence and vertical-scroll restoration; adjacent data/fonts preload. Controlled live statuses verified explicit→inferred current movement with errors retained; screenshots at /tmp/browser/reader-paging, nine tests pass, build OK. Actual-phone live recognition is unverified.
- [x] Fix active correct/unsure glow and inferred/current word, shared surah strips/Bismillah across layouts and scroll clipping below header. Page50/page604 and phone/desktop screenshots verified; controlled live fixture preserves wrong/skipped, 6 tests pass. AI engine and mic hook untouched.
- [x] Guard the stopped result before merging; preview typecheck now reports build OK and 6 reader tests pass. AI engine unchanged.
- [x] Match precision Quran reader reference: viewport-centered title/mic measured at 393/360/1280px, continuous frosted dock, balanced source-line opening pages and retained 15-line page3. Screenshots in /tmp/browser/precision-reader; search/settings/hide/mistakes/more/playback and mic consent checked, no browser errors; four reader tests pass. Actual-phone microphone and native safe-area behavior remain unverified.
- [x] Restyle Quran v2 opening pages with compact authentic QPC source lines, outline ornaments, cream/olive palette and floating controls; dominant-page header verified scrolling both directions. Pages 1/2 and 15-line page3 captured at /tmp/browser/quran-opening/; phone/desktop, settings and hidden words checked without browser errors. Eight existing tests pass; build OK. Source line breaks intentionally differ from the inaccurate reference text; mic/follow/Hifz logic unchanged.

- [x] Polish Hifz home order/cards/scroll-away controls/positive streak; distinct automatic setup paces (45 min = 7 lines, 60 min = 10 in preview), hidden setup tab bar and forecast guidance; hydration-safe task page matching; meaning source font/names, labeled icons and stacked mic caption; source-word transliteration and single ayah number in both readers. Fresh plan created/read back; page602 task opened602 despite saved604 in both readers, no browser errors. Home top/middle/bottom and final setup screenshots in /tmp/browser/hifz-polish/. 47 focused tests passed before final page-ready regression; native microphone/haptics not claimed verified.

- [x] Add independent quran_v2 gate and cumulative seven/ten Settings version taps; actual Settings UI verified seven enables only Hifz, ten also enables Quran v2. Unit tests cover toggle off/progress preservation. Legacy Quran reader and More retained and checked with flag off.
- [x] Add flag-only Read & Listen card/calligraphic names and Programs section; reciter carousel/search preserved. Programs retain independent Hifz/Arabic gate.
- [x] Add shared themed reader with three layouts, navigation/settings previews, player, smart/follow mic, reveal, session mistakes/replay and modern Echo controls. Casual mic never saves Hifz progress. Stream continuation is implemented but real cross-page recognition remains unverified.
- [x] Integrate flag-only Hifz reader through existing mic/result/save callbacks, preserving lesson/review grading. Page-604 presentation verified; 21 focused gate/reader/recording/performance tests pass. Complete new-layout three-pass lesson/review and drill flows remain unverified, not claimed complete.
- [x] Capture home, three layouts, navigation, Aa preview, hidden words, real-mic state, real stopped-recitation mistakes, Programs, Echo and shared Hifz screenshots in /tmp/browser/quran-v2/. Phone/desktop checked, chrome leaves page stationary, no browser errors, build OK. Requested live wrong-word and elsewhere-card captures unavailable: controlled module fixtures did not load; no authentic screenshot is claimed. Real Al-Ikhlas input yielded skipped results (including unrecited following surahs); checker accuracy, native haptics and iPhone continuation require device testing.

- [x] Hide all Hifz/Quran voice/Echo, Voice Lab and Arabic beta tools behind seven Settings version taps only; no public Join/Leave beta or code field. Direct visits and unlock/relock verified; 3 tests pass.
- [x] Add teacher-qualified tajweed tips, explicit adult-only signed-in private problem reports/deletion, and public acknowledgements/licenses; omit the cancelled public beta code screen and preserve layouts/gestures. Signed-in recorded lesson scored Solid 100, Send report succeeded and read back, UI deletion removed reports and private files; 15 focused tests pass, no browser errors, build OK. Consent/report/credits/result screenshots captured; tips screenshot uses a labeled controlled fixture because the clean recording yielded no tips. Actual-phone behavior, external OAuth round trip and full third-party license audit remain unverified.

- [x] Strengthen shared privacy/terms for Hifz AI, local replay, external services, adult-only reports, feedback, third-party licenses and non-waivable rights. All four pages verified with November 1, 2026 date and no browser errors. Sample consent/upload/deletion workflow now verified; hosting policies, full shipped-asset licenses and legal enforceability require external review before claiming compliance.

- [x] Add memory-only AI recording, timed replay and Correct/You mistake clips.
- [x] Add retained-stream hands-free reviews, pause and final page summary.
- [x] Add shared beta Echo mode in lesson listening and Quran reader, silence-only optional checking.
- [x] Add lesson translations, source-selected tafsir and idle word meanings.
- [x] Add engine-backed My weak spots with sequential AI drill practice.
- [x] Add once-only milestone moments and explicitly shared image cards.
- [x] Test central flows and capture all seven requested screenshots. Recorded lesson scored Solid 100; full-page review scored Good 83–88 and auto-turned 604→603 with one mic permission; Pause/Resume retained the mic without a summary. Tafsir, echo playback, weak-spot browsing, recorded review readback and share image verified. 36 tests pass. Actual-phone behavior and optional Echo recognition accuracy remain unverified.

- [x] Replace Quran voice search with engine-managed confident/15-second sessions, live bars, repeated-phrase locations and uncertain guesses. Trimmed recorded Al-Ikhlas auto-stopped at confident 112:1; Open in mushaf reached page 604. Early mic stop showed the uncertain message; 9 focused tests passed. Repeated-location/Maybe rules passed unit tests; controlled browser fixtures did not load and are not claimed verified.
- [x] Restore lesson-matching 48px surah-heading rows before all three surahs on follow page 604; screenshots confirm three visible Basmala lines on phone and desktop. Preview has no browser errors and latest build is OK; actual-phone mic behavior remains unverified.

- [x] Add My Mushaf memory map and slipping review nudges; checked 604 buttons/30 juz rows and page 312 Review now opens manzil session.
- [x] Add optional Salah portions with source surah/ranges and saved engine light reviews; browser readback confirmed salah history.
- [x] Add prayer-time-gated sleep preview and unrecorded morning recall; real audio played three times, saved next-day passage, after-Fajr recall left Hifz state byte-identical. Recorded input scored Solid 99/100 and Good 80 on a later run with dropped opening words; accuracy/phone haptics remain unverified.
- [x] Add voice answers using drillRange and startListening to every drill, plus Quran-source 15-line position quizzes; real Al-Ikhlas voice answer advanced drill 1 to 2, position answer highlighted source line 13.
- [x] Capture each screen in walkthrough collection; phone-sized preview has no browser errors, latest build OK, 27 focused tests pass.

- [x] Add beta-only Quran Follow the imam and Find an ayah modes with themed Madani pages, direct word highlights, English crossfade/size, wake lock and eight-second/early-stop search. Browser recorded Al-Ikhlas follow locked to 112:2 and turned to page 604; search returned incorrect 2:60, an engine accuracy limitation (not claimed accurate). Both source-text result and Open in mushaf flows/screenshots checked; 25 tests pass. Real-phone recognition/wake lock unverified.

- [x] Connect AI mastery, hesitation and drift results to one-mic lessons/reviews; every attempt records bridge evidence, third clean lesson pass credits lines once, whole-page review passes once. Recorded Al-Ikhlas scored Solid 100 with saved history; controlled hesitation/drift fixtures verified Good, dots, comparison/source text/audio and completion. 36 tests pass, preview has no browser errors, page stays stationary; phone checks and naturally occurring drift remain unverified.

- [x] Daily pickers open with source content, surah/collection/topic browsing, optional search and Load more; compact hadith previews expand fully. Signed-in phone flow verifies both selections reach scheduling, 5 scheduling tests pass and build OK; widget behavior untouched.

- [x] Correct missing editor session in preview: encrypted Secure/HttpOnly SameSite=None partitioned cookie, cross-site write rejection and explicit lost-session error. Both real source saves/read-back, refresh and sign-out pass; defaults untouched and test assignments removed. Actual hosted iframe retry still needs user confirmation; local cross-site reproduction is unavailable.

- [x] Build restricted daily Quran/Sunnah editor: secure server session, source lookup, yearly calendar and date/week/range assignments. Seven tests pass; mobile source searches, both saved selections/read-back, refresh session, restore rotation and sign-out verified. Test assignments removed. Native same-day cache/refresh behavior unchanged; publish required.

- [x] Fix Hifz lesson flow: cancellable 3× qari/auto-Read/Skip, AI default and Self fallback, hidden/reached AI words, multi-surah correction/override/weak spots, resumed waveform and reachable action. 50 tests pass; actual recorded audio through browser mic verified live updates, stopped qari, Correct → override → Chain → saved sabaq. Skip, decline, denied mic, stationary page and fallback Session complete verified. Model flagged errors on qari recording, so accuracy/clean-pass end-to-end and actual iPhone microphone/haptics remain unverified; clean-pass rules covered by tests.

- [x] Connect hidden free on-device Hifz checker: consent/progress, cached model/runtime/114 answer keys, mic waveform, word feedback, safe Retry and attribution. 47 tests pass; actual Al-Mulk recorded audio through browser mic reaches final results and offline restart; unchanged mushaf/gestures checked. Installed-phone microphone/haptics and recognition accuracy remain device checks, not claimed verified.

- [x] Aligned Home and Your plan realistic estimates and suppressed repeated date warnings; 11 tests pass and saved 45-minute phone flow shows July 2034 / 7 yr 8 mo consistently.

- [x] Made reminder tracks/thumbs larger and clearly contrasted; added frosted Edit plan back arrow. Phone screenshots and return without saved-plan changes verified; native reminder activation remains device-only.

- [x] Matched action rows with larger dark text and soft circular icons; body-portaled Salah/Juz/reminder popups clear navigation, named surah choices replace page-only grids, Salah save and Start verified; 4 targeted tests and build pass.

- [x] Enlarged dark Your Hifz text; fixed partial learning pages counted as fully memorized in Juz stats, added exact page counts and kept proportional fill; 16 tests pass.

- [x] Softened Today to reference olive gradient and made heading frost slimmer/more transparent; phone screenshot and Start verified.

- [x] Darkened Today with an opaque deep gradient, raised home 8px further and added the frosted heading; phone screenshot, popups and Start verified; build OK.

- [x] Refined Today close-up with softer shaded gradient, relaxed lettering, tighter spacing and pale Start pill; moved content up 10px, reviewed phone screenshot and verified Start and popups.

- [x] Match memorization home references: removed top Hifz label, revealed mountains, restyled Today/progress/map/streak/actions; saved-plan phone screenshots, Juz/Salah/reminder popups and Start session verified.

- [x] Verify/improve Advanced checkbox, gradient choices, draggable Hifz popup handles and outside-tap dismissal; checkbox toggles, saved choices, advanced outside/drag dismissal and customization drag verified.
- [x] Remove duplicate finish summary for Juz Amma/selected-surah setup, keeping only side-by-side estimates; phone flow and 9 estimate tests pass.

- [x] Make Advanced options a reference-style popup, slim plan heading, and show all juz completion dates; phone screenshots checked, all 30 dates visible and advanced choices saved correctly.

- [x] Show separate Juz Amma/selected-surah and whole-Quran estimates on daily-time setup; 9 tests pass and both phone flows verified.

- [x] Match Your plan references: frosted heading, goal overview, milestone pills, time chart and rounded actions; phone screenshots compared, advanced toggle and plan saving verified, 6 tests pass.

- [x] Reflect the chosen finish date in the summary, retain time-limit warnings and center summary text; 6 tests pass, phone screenshot and date/pace switching verified.

- [x] Match the finish summary reference with calendar icon, stacked serif date and compact details; phone screenshot and customization verified.
- [x] Match Customize pace popup to the new reference images; phone top/bottom screenshots, both tabs, reachable Done and saved override verified.

- [x] Simplify Hifz to time-first automatic pace selection, cached effective finish estimates, selected summary and custom bottom sheet; 18 tests pass, phone visuals checked, automatic and custom saved choices verified.

- [x] Apply exact approved Hifz timeline engine and rebuild pace/date/custom selection before time-budget confirmation; calculation tests and complete phone setup/save verified, including both warning choices.

- [x] Match the daily-time setup to reference: frosted heading, no label, rounded time rows and fading bars; phone screenshot, all six options, Next, Back and retained selection verified.

- [x] Make custom surah memorization order visible and editable; 8 tests pass and phone checks verify numbered taps, reordering, reopening and saved plan order.

- [x] Reuse the Hifz known-surah popup for starting-point surah choices; phone screenshot, search, selection count, retention, Done and Next verified.

- [x] Match the Hifz back button’s frosted finish to Settings; phone visuals and back navigation verified.

- [x] Give the surah popup a calm, light theme-matched background; phone visual check passed.
- [x] Add the shared left-side back button to Hifz setup and home; return to More verified.

- [x] Replace Hifz known-surah dropdown with a searchable frosted selection popup; search, selection retention, Done and Next verified.
- [x] Move Hifz setup below Settings and respect phone top safe areas; phone-width visual check passed.

- [x] Improve the Hifz already-memorized setup step with reference-inspired readable choices, clear selected states and theme-aware surfaces.

- [x] Hifz program screens on the src/lib/hifz engine: 5-step plan setup, home dashboard (today card, timeline, streak/forecast, juz map, weak spots, salah logger, reminders, edit plan), session flow on the recite page (manzil/sabqi review with evidence grade sheet, sabaq listen/read/recite/correct/chain, drills, link, end screen), try-first reveal lock, morning/sleep reminders (910xxx/911xxx IDs). All behind hifz_beta; verified on phone-size browser; 49 hifz/recite tests pass.


- [x] Removed Hifz Sounds option and silenced saved sound preferences; reference-inspired Aa icon rows, switches, compact choices and fixed header verified on phone.

- [x] Hifz entry and direct page gated by exact hifz_beta="1"; phone checks confirm seventh-tap unlock/relock, hidden default, direct URL redirect and preserved progress; 51 targeted tests pass.

- [x] Hifz haptic-first dispatcher and saved Haptics/Sounds defaults, 13 local sound effects and strip fallback; 47 targeted tests pass and phone browser verifies reveal, wrong marks, pulses, sounds and persistence. Physical native haptic feel still needs a device check; future AI/microphone events have patterns but are not active features.

- [x] Hifz measured layout: 22px page-number clearance and equal inner padding; stationary overlays hide strip while controls show, verified on phone.
- [x] Title sheet page/surah/juz navigation; Arabic/reversed drag swipes, adjacent data/font caching, boundary resistance and saved reveal-state restoration verified; 26 targeted tests pass.

- [x] Hifz frame scale 0.5, 12px margins and no gap to strip; shared QCF V2 sizing, opacity 0.14 and 48px cartouche verified at 393/501/1280px; font failure shows loading without fallback; 20 targeted tests pass.

- [x] Smooth Hifz controls entrance; phone touch checks confirm an eased fade/slide, stationary page and reveal strip, partial tab-bar coverage, and working settings/toggle.

- [x] Fix Hifz pointer taps and word-mark exceptions; phone touch checks verified show/hide, Aa settings, 4-second idle timeout/settings hold, swipe navigation, strip isolation and no nav overlap; 20 targeted tests pass.

- [x] Integrate supplied immutable mushaf components/artwork only on Hifz; all 16 theme/phase pairs checked, 15 rows without overflow, reveal/grading/navigation and saved settings verified on phone and desktop; 16 targeted tests pass.

- [x] Replace only fresh recite page with themed ornamental Madani mushaf, hidden-word controls and settings; reveal/marks/auto-hide tested, 15 rows and no overflow in Rose, Ocean and evening

- [x] Fresh standalone Hifz recite page from uploaded brief, isolated from retired Hifz
- [x] Use existing artwork only; skip new background images, night mode and rising-sun effects
- [x] Verify self-check through all 12 ayahs of page 562, word marks, settings persistence, page navigation, qari playback and no clipped lines; 134 tests pass

- [done] Frosted backdrop for Quran search bar when scrolling up (verified at phone size)
- [done] Add reciter photos from user-uploaded Shuyookh_Profile_PNGs.zip (59 portraits wired via CDN assets)
- [x] Tapping the minimized Quran player must not restart recitation
- [x] Full screen Quran reading
- [x] Pink morning English verse highlight visibility

- [x] Ilm Guide giveaway (oaths, progress, referral link, entries in admin)
- [x] Hide Zakat calculator tile and due card from More (kept for a later revival)
- [x] Remove the selected-reciter sound-bar effect from the All Reciters list
- [x] Move Continue Reading clear of the Choose a Reciter panel
- [x] Favorites lead the home Choose a Reciter strip with no repeated names
- [x] Preload reciter portraits in the background so avatars never sit blank

- [x] Smarter hadith search + highlight
- [x] Stop over-scroll below hadith Prev/Next

- [x] Hadith loading pill -> animated progress bar with a patience line
- [x] Compact hadith title card (verified 161px, 14px padding)
- [x] Adhkar mini bar sits under the Quran player
- [x] Rose theme morning wallpaper replaced with the blush misty valley sunrise
- [x] Lavender (twilight) theme morning wallpaper replaced with the twilight mountain mist
- [x] Ocean theme morning wallpaper replaced with the ocean mist mountain valley
- [x] Emerald theme morning wallpaper replaced with the misty emerald valley sunrise
- [x] Sand theme morning wallpaper replaced with the golden misty valley at sunrise
- [x] Midnight theme morning wallpaper replaced with the moonlit mountain valley mist

- [x] Prayer timeline opens as a lower partial sheet; settings button hidden while it is open
- [x] Prayer timeline sheet a little taller (min(76dvh, 690px) — top edge ~24% down, 641px of 844px)
- [x] Player: with "Play entire Quran" on, the next surah keeps the player minimized
- [x] After-salah sheet: close button works with a finger tap; sheet a touch shorter
- [x] Prayer timeline: a tiny bit taller
- [x] Prayer timeline: open focused on today, not between days
- [x] Prayer timeline: swipe-to-close only from the top handle line
- [x] After-salah sheet: card drop shadow removed; sheet tinted deeper so the card reads




- [x] Player: shuffle/repeat engaged state clearly visible (accent tint + ring)
- [x] Salah dismiss button reads "Tap to mute next adhan"

- [x] Remove Hifz screens, navigation, reminders, local progress and code; preserve Arabic review rules and Quran tajweed (129 tests pass; browser checks pass)
- [ ] Permanently delete retired Hifz cloud backups — blocked by the backward-incompatible database migration safety setting; backups are inactive and marked deprecated

- [x] Rebuild Arabic Companion on src/lib/arabic v2 engine: placement, home (Today/Read/Understand/progress/settings), step player (all step kinds), recording studio /app/arabic/record, reader known-word meanings, Programs subtitle

- [x] Replace app home with supplied sunrise/glass reference dashboard and Home/Quran/Salah/Progress/Profile navigation; Morning moved without resetting counters, daily verse and saved prayer settings reused, real-progress/self-mark goals verified after reload. Both adhkar entries and all tabs checked, phone/desktop screenshots reviewed, 13 focused tests pass. Real iPhone safe-area and native installation remain device checks.
- [x] Apply the layered cool blue-grey shadow (0 0 0 1px .03, 0 2px 6px .06, 0 10px 24px .10, 0 24px 48px -12px .12) to all four hidden Home cards, the navbar bar and the mic button; keep overflow visible on the grid and every wrapper above it and leave at least 24px around the grid so the shadow is never clipped.
- [x] Continue card collision resolved per the owner’s choice: a 60x32 gauge aligns with the percentage baseline, with the full one-line caption below; phone and desktop browser checks passed.
- [x] Replace the hidden Home Evening/Morning Adhkar line chart with the owner's exact 64x40 SVG (gradient #E98A9B 0.32/0.12/0, stroke #E5788C 2.6), right edge 14px from the card edge and bottom on the caption baseline, with a per-instance useId gradient id.
- [x] New-design reader opening position: surah opens with its banner 12pt below the header (mid-page too, both modes); juz/page opens at the page top; only Continue lands on the saved ayah with a 1.5s highlight.
- [x] New-design Scroll mode: content-height pages, 20pt gaps with centred page number and thin dividers.
