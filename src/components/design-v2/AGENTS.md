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
- New-design mushaf pages use ReaderPage `dv`: one glyph size per screen derived from line width (0.0595×, the narrowest measured Madani ratio) and capped by the 15-slot height, with a per-page shrink only as an overflow safety net.

- The reader's mushaf text style is a device choice (Smooth Uthmanic run vs Printed QPC run) rendered by ReaderPage's run(); fitDv measures lines with justification disabled so a short line keeps its natural width and only genuinely full lines stretch.
- Home and the Quran Hub are positioned in screen coordinates: the shell drops its safe-area top padding for them and their headers sit at max(78pt, safe-area + 14px), so phones don't get the status-bar inset twice.
