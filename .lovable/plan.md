# Teacher review page

Build `/teacher` as a calm, phone- and desktop-friendly review workspace for the existing Tajweed beta.

- Add a password-only sign-in checked entirely on the server. Return a signed, short-lived teacher token and require it on every session list, recording link, label, review, statistics and export request. Keep the supplied password and token-signing key in encrypted project secrets.
- Add a private `teacher_labels` table for word-level decisions, notes and original app results. Only the verified teacher server path can read or write it.
- Build the two-pane student/sitting directory with unreviewed counts, newest-first takes, colour totals, Unreviewed/All/Has disputes filters and responsive phone navigation.
- Load private session ZIPs through short-lived signed links, unzip them in the browser, and render each take’s Arabic words with red/grey/gold/plain states. Add word clips, ayah playback and a full-recording player with a moving highlight.
- Add the ordered review queue: student disputes, grey, red, then gold. Provide the three large verdict actions, the full correction-type picker and optional notes, plus missed-mistake labeling on plain words. Save labels immediately with a small saved indicator and desktop 1/2/3/Space shortcuts.
- Add Done with an optional student note, updating all takes in the sitting so the existing `/tajweed` notes and marked-word feedback appear for that student.
- Add a date-ranged Export ZIP (last seven days by default), containing each take’s recording/debug data, labels and disputes, plus a manifest CSV. Add the matching reviewed-count, per-colour agreement and missed-mistake statistics.
- Add focused tests for token rules, queue ordering, clip timing, label/export transformations and review statistics. Verify sign-in, ownership protection, reviewing, saving, student feedback and export in the browser at phone and desktop sizes. Do not modify `src/lib/hifz-ai/`, the reader voice hook, replay playback or unrelated pages.

## Technical notes

Use server functions with dynamically loaded privileged backend access after token verification. Keep teacher tokens in tab-scoped browser storage, use short-lived signed recording URLs, and generate export ZIPs client-side with the existing `fflate` dependency.