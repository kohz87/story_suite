# REPORT-FIX (H11, after H11-1 and H11-2; both reviews are the same text)
Merged origin/next first (lead note). Conflicts resolved: STYLES list (kept `skills-edit`, added `edit-window`), `game-pages.css` (upstream's `:not(.ef)` rules, with `.ew-ov` added next to `.gframe`), `sheet-desk.test.js` (the lane's version without the wizard test, which upstream removed), `st-entry.test.js` (stylesheet count 33), codemap/jobs/changelog-detail (both sides kept, maps regenerated).

1. **Stale window outlives the suite (major): fixed.** New `ui/kit/edit-window-registry.js` records every open window per host; `ui/mount.js`'s view `onClose` now calls `closeEditWindows(view.root)` next to H9's `editWindow?.close()`. That covers the dim click, chat change and `suite.close()`; each window is cancelled, its back-stack entry released. Test: `tests/ui/kit/edit-window-close.test.js`. (The same path the H9 window uses.)
   - Switching H9's skill Edit to the shared window: not done, not simple. It is its own `gframe gedit` frame with in-body Save/Cancel and its own CSS/tests; it already closes from the same view `onClose`. Left for the lead. H10's Bag Edit is not on origin/next as a separate window.
2. **Escape with no back-stack: fixed.** Each window also listens for Escape on the document (capturing) and only the newest window acts, so it no longer matters where the focus is; the page beneath is not closed. Test covers newest-only.
3. **Plug-in prompt Reset then Cancel: fixed.** Reset now closes the window (as the prompt block's Reset does) and sets the box to the built-in text after the window's cancel restore; test added in `plugin-prompt.test.js`.
4. **Header sizes: fixed.** `.ew-top` padding 10px 14px, title 14.5px, ✕ 30px / 14px as the game screen; the desktop overrides are gone; on touch the ✕ gets a 44px hit area (as `.gx`). `kit-sheet-scrim.test.js` now expects ≥30px.
5. **Check numbers roomy fields: fixed.** `.ew-ov .gpill-in` is 44px tall with 15px text and a 32px number input (`edit-window.css`).
6. **Dead CSS: removed** `.qeh`, `.sh-scene`, `.scsheet .sch`, `.pb-new`, `.gsetdate-form`, `.gfields`/`.gfield`, `.geditor-slot`, the `:is(.qeh,.sch)` heads and the `.qsheet.wsheet[data-edit]` rules in sheet-desk.css. The kept `.scsheet` rules are still used by `ui/sheets/scene-sheet.js`.

Not code-fixable here: light scheme in the harness, no replica look, the dossier editor render (reviewers' notes); `add-memory` dead entry is the lead's call.

## Run
Touched tests: kit, plugin-prompt, kit-sheet-scrim, mount, st-entry, settings, game, tabs, sheet-desk, skills-edit-window, people-manage: all pass except failures that also fail on origin/next (`mount.test.js` "closes a person's page", `sheet-desk` light 1280/1920). `npm run check` ok, `git diff --check` clean.
