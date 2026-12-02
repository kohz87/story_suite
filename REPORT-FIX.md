# REPORT-FIX (V1, round 4: V1-check findings)
origin/next (it holds the merged V1) was fast-forwarded into this branch first.

1. **ui-mock still drove the deleted `.sov` overlay (major): fixed.** `scripts/ui-mock/views.mjs`: `SETTINGS_NAV` is now `.gnav .subnav, .setup-body`, and `SETTINGS_OPEN` is `[GAME, 'Game screen', 'Settings']`. The second "Settings" step and the stale comment are gone.
2. **No `field-sizing` fallback (minor): fixed.** `ui/css/game-screen.css`: numbers `width:5ch`, pills `width:4ch`, choices `width:auto`. Inside `@supports (field-sizing:content)` the numbers and pills switch to `width:auto;field-sizing:content`, and the choices get `field-sizing:content`.
3. **CHANGELOG line (minor): fixed.** It now says only "Settings: numbers and choices read as plain text (the box shows on hover), and small text no longer glows on a light theme." The frame change is H1's line.
4. **People page leftovers (minor): not done.** The pill borders on Starting values and Pacing, the unit gap and colour, the Composition pill and the Custom fields "—" button are unchanged. I made no replica or harness pass this round, so I could not check the changes against the mock, and left this rather than guess.

Notes: the 60 failing tests in other files (dossier, help-page, and so on) also fail on origin/next, so they are not from this lane (the check says the same).

## Run
`node --test tests/scripts/ui-mock-*.test.js tests/ui/css/*.test.js`: 28 pass, 0 fail (the ui-mock tests use a fake page). `tests/ui/rendered/setup-pages.test.js` was run in the same batch as the css tests, but its result line did not show. Run alone it was not re-run. `npm run check` exit 0, `git diff --check` clean.
