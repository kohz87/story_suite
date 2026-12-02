# REPORT-FIX (V1, round 4: V1-check findings)
origin/next (it holds the merged V1) was fast-forwarded into this branch first.

1. **ui-mock still drove the deleted `.sov` overlay (major): fixed.** `scripts/ui-mock/views.mjs`: `SETTINGS_NAV` is now `.gnav .subnav, .setup-body`, and `SETTINGS_OPEN` is `[GAME, 'Game screen', 'Settings']`. The second "Settings" step and the stale comment are gone.
2. **No `field-sizing` fallback (minor): fixed.** `ui/css/game-screen.css`: numbers `width:5ch`, pills `width:4ch`, choices `width:auto`. Inside `@supports (field-sizing:content)` the numbers and pills switch to `width:auto;field-sizing:content`, and the choices get `field-sizing:content`.
3. **CHANGELOG line (minor): fixed.** It now says only "Settings: numbers and choices read as plain text (the box shows on hover), and small text no longer glows on a light theme." The frame change is H1's line.
4. **People page leftovers (minor): not done.** The pill borders on Starting values and Pacing, the unit gap and colour, the Composition pill and the Custom fields "—" button are unchanged. I made no replica or harness pass this round, so I could not check the changes against the mock, and left this rather than guess.

Notes: the 60 failing tests in other files (dossier, help-page, and so on) also fail on origin/next, so they are not from this lane (the check says the same).

## Run
`node --test tests/scripts/ui-mock-*.test.js tests/ui/css/*.test.js`: 28 pass, 0 fail (the ui-mock tests use a fake page). `tests/ui/rendered/setup-pages.test.js` was run in the same batch as the css tests, but its result line did not show. Run alone it was not re-run. `npm run check` exit 0, `git diff --check` clean.

# REPORT-FIX (H9, both reviews carry the same 8 findings)

1. **Reader name no longer stored (major): fixed.** `skills.apply` takes `reader` (the persona's name, at most 80 characters) and stores it in the skills state, so `~ hit Astra` and `who: Astra` reach the reader and replay does not read the live persona. The You view-model carries `persona` (`ui/select/build.js`); Save and Import send `reader` when the persona differs from the stored name (Save with no row change but a new name still writes it). Limit: the name is stored at the first Save or Import, so a reader who never opens Edit still has "you" only until then. Tests: apply.test.js, skill-edit.test.js.
2. **Add with a taken name overwrites (major): fixed.** New Edit rows send `fresh: true`; `skills.apply` refuses (REFUSED, "The reader already has …") when the name is held, including two new rows of one name in a batch. Import entries do not set it (same name = update, after Preview). Tests added.
3. **Apply kept stale preview (minor): fixed.** An `input` listener on the box clears the entries, disables Apply and empties the preview. Test added.
4. **Import closed the window and dropped row edits (minor): fixed.** Import Apply is held with "Save or cancel the changes above first, then import." while rows have unsaved changes (`blocked` in the editor ctx). Test added.
5. **Light file picker (minor): fixed.** `::file-selector-button` styled like the other dark 44 px buttons (`skills-edit.css`). Not re-photographed.
6. **`skills.edit` dead (minor): fixed.** `edit-command.js`, its registration, jobs.json entry and its tests removed (its cases moved to `skills.apply` in learn-edit.test.js); codemap regenerated.
7. **Wizard leftovers (minor): fixed.** The `open` comment in `sb-port.js` and every `:not(.wz)` in `sheet-desk.css` removed. sheet-desk rendered: the same 6 light-theme failures as on the merge-base, no new ones.
8. **Edit window not tied to suite close (minor): fixed.** `ui/mount.js` keeps the open Edit window and `suite.close()` closes it first.

## Run
Touched tests (tabs, shell, select, chat, skills module, ui-gaps, skills-edit-window, sheet-desk) pass except the known ones: `ui-gaps/live-commands` (`settings.explain`, H1's) and the 6 sheet-desk light-theme dims, both failing on the merge-base. `npm run check` ok, `git diff --check` clean.

# REPORT-FIX (P1, round 2: findings of P1-check.md)
1. Code map sentences for hidden-words.js and inspect-hidden.test.js said "join words": reworded in docs/codemap/jobs.json, `npm run codemap` run (docs/codemap.md regenerated).
2. reply-view.js JSDoc: "join words and" removed.
3. modules/people/adapter/create.js: stale `people.travelling` doc comment deleted.
Merged origin/next first (clean, codemap regenerated, not hand-merged).
Tests: inspect-hidden passes; `npm run check` ok; git diff --check clean. Round 1 findings (see REPORT-FIX-prev-1026.md) stay fixed.
