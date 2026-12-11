- Experimental Home UI lives here, outside immutable home/recite/AI modules, and consumes existing home-data contracts without recalculating scores or progress.
- The exact device flag gates Home; the raw preview URL opts in from any route after hydration, never from deployment configuration, so publishing alone preserves public Morning.
- Settings uses an independent ten-tap design counter alongside legacy beta gestures; do not silently replace or reset the existing seven/ten-tap behavior.
- Morning Home-card navigation uses the compatible morning alias to avoid returning to the experimental dashboard; Smart recite uses the existing UnifiedReader initialMode through optional Quran search state.
- Hifz routes accept the design opt-in without changing the saved Hifz beta flag, so a Home-card visit cannot leave Hifz enabled after design is disabled.
- HomeSky renders once unchanged; semantic experimental palette values live in shared styles and all experimental layout selectors are scoped to this UI.
- Reuse TajweedFan unchanged inside a size/position wrapper and scope Mulish to the experimental Home, so shared dashboard rendering and fonts stay intact.
- Home demo fixtures are display-only and gated by home_demo after hydration; reader actions use actual saved history, so sample data never enters progress writers.
- Settings and URL demo controls share one device-flag writer and change event so the visible switch and Home always agree.
- AppLayout owns NewDock across the four experimental tabs; route-derived selection and one transform-animated pill preserve motion through navigation without changing the legacy dock.
- QuranHub consumes authentic source/query contracts and device history, with collection/search state in the Quran URL; protected Home, recite and Quran-player modules remain read-only.
- Quran Hub geometry uses one capped 390pt scale, clean full-row reading buttons with long-press actions and separate collection pills; scoped shadow tokens leave Home and the dock unchanged.
- Quran Hub uses a fixed-height flex page ending at the dock top; a shadow-visible outer card surrounds the internally scrolling, rounded collection clip and bottom fade, with clearance for the body-portaled mini player. On short screens, the upper panel scrolls independently to keep the collection usable without page scrolling.
- AppLayout owns NewQuranMiniPlayer for all design-opted-in app routes, subscribing to the existing player and reserving scrolling clearance so playback and controls survive page changes.
- The mini player's hydrated body portal stays above the body-portaled reader but below reader dialogs; keeping React ownership in AppLayout preserves it across navigation.
- Hidden playback loads through a cancellable adapter without autoplay, then starts only the current request; stop invalidates pending work without editing the protected player.
- Verse destinations omit initialPage so the existing reader lands on the verse; only page-grid actions pass explicit page navigation, avoiding shared-page surah mislandings.

- The skinny shared mini player reserves its content plus progress height in collection clearance and clips only its own artwork/progress inside its corners; real portraits resolve locally first, then through the existing Quran portrait source before initials.

- Home and Quran Hub share PageHeader title/avatar geometry; the Hub scopes its single-line header depth without changing Home, and shared content width tokens align the mini player with the collection container.
- The design_v2 reader skin lives in design-v2/ReaderChrome.tsx and is switched inside UnifiedReader only when design is on and there is no lesson/beta, so Hifz lessons and the Tajweed beta keep their chrome; themes override mushaf tokens via the provider style.
- New-design mushaf pages are fitted by `quran-v2/dv-fit.ts`: Smooth uses one size for every page (text width / 18.6em, measured over the whole mushaf), justifies every full line, tightens word spaces before shrinking a rare long line, and centres a surah's last line; Printed fits each page's widest QPC line and spreads words edge to edge; pages 1–2 use larger centred lines.
- Smooth renders `text_qpc_hafs` (the encoding KFGQPC Uthmanic Hafs is drawn for; `text_uthmani` shows broken glyphs) and colours tajweed per letter from `text_uthmani_tajweed`; Printed colours whole words.

- The reader's mushaf text style is a device choice (Smooth Uthmanic run vs Printed QPC run) rendered by ReaderPage's run(); fitDv measures lines with justification disabled so a short line keeps its natural width and only genuinely full lines stretch.
- Home and the Quran Hub are positioned in screen coordinates: the shell drops its safe-area top padding for them and their headers sit at max(78pt, safe-area + 14px), so phones don't get the status-bar inset twice.

- New-design saved Mistakes reuse the device log and normal mic consent; Qari resolves each word’s page, and the session pill stays independent, so history never rewrites current-session feedback.
- "You" in the after-reciting sheet plays through `lib/hifz-ai/word-clip.ts`: each mistake word is cut from the decoded recording into its own WAV when the sheet opens and played with a plain <audio> (Web Audio is muted by the iPhone silent switch); never seek the full recording for single words. Skipped words have no "You" clip.
- Long press (0.45 s) on a mushaf word opens `VerseActions.tsx`'s verse bar above the ayah (Play, Repeat (verse loop via quranPlayer.repeatVerse), Recite, Tafsir, Save, Review (hifz weak spot), Copy); its engine helpers live in `lib/recite/verse-actions.ts`.
- While reciting, the bar stays with the mic as the live recording button; tapping the page hides the whole bar (mic included) and recording continues.
- All new-design bottom sheets (.dv-sheet, .dv-goto, .dl-sheet, .rp-sheet, .qh-sheet) share `sheets.ts`/`sheets.css`: one iOS spring in/out, one grabber, a light fading backdrop, and swipe-down to close (top 64pt always, anywhere once scrolled to top; closes via Escape so each sheet's own close runs). Never give a sheet `transform: ... !important` or its own enter animation; add new sheet classes to SHEET_SELECTOR and the CSS list.

- NewSalah is presentation-only: app.salah owns all prayer state, fetching, notification handlers and sheets; its Month trigger reuses PrayerTimeline without changing the legacy card. PageHeader children supply only page-specific city/Qibla controls, preserving shared avatar geometry.
- The new design is dark only: theme-store adds `html.dv-dark` and forces dark tokens whenever the design_v2 flag is on (pre-paint too), without touching the adhkar morning/evening phase. `design-v2/dark.css` maps every new-design role onto the sampled dark palette (navy ground with a top-left glow, translucent-white "glass" cards, hairlines and raised circles) and holds the per-screen offsets measured against the owner's dark mockups.
- NewMore (gated in app.more.tsx) shows SunnahOfTheDay's "dv" variant (typographic block, saved sunnah list in `adhkar:saved-sunnah`, same sheet) and the 12 tools as app-icon tiles; glyphs live in `more-icons.tsx` (white fills, translucent-black cut-outs) on per-tool gradients in `new-more.css`.
- The new-design reader opens in Night unless the reader saved Paper or White (`dvMushafTheme`). Every new-design popup (reader sheets, Go to, Now Playing/Follow/queue, reciter picker, hub sheet) has its dark styles in `dark.css` under `html.dv-dark`; legacy popups follow the forced dark app tokens.
