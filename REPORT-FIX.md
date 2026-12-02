# REPORT-FIX (H11, round 2: the 4 findings in H11-check.md, per the lead note)
Merged origin/next first (only conflict: the old REPORT-FIX.md, replaced by this one).

1. **Escape cancelled the newest window on every host (minor): fixed.** `ui/kit/edit-window-registry.js` now keeps one oldest-first list across all hosts; `isTopEditWindow(closer)` is true only for the last window anywhere, so one Escape closes one window. Test: `tests/ui/kit/edit-window-close.test.js` (card root + suite root). Also removed that test file's unused `createBackStack` import.
2. **Bag item spacer drew a rule line (minor): fixed.** `ui/css/edit-window.css`: `.su-root .ew-ov .brow > .grow` is block, no padding, no border (as before the lane), so the setting-row rules no longer apply to the spacer.
3. **Empty 44px gap right of Edit (minor): fixed.** `.su-root .ew-ov .bhact .xgap { display: none }` (the ✕ is in the window header). The sheet-frame use of `.xgap` is unchanged.
4. **More dead CSS (minor): removed** the `.wov` hide rule and the `.sh-body > .qsheet.wsheet` rule in `ui/css/sheet-desk.css` (and the comment sentence about them).

Not touched (per the check's notes): H9's skill Edit stays its own component; light scheme, replica look and the dossier render cannot be checked here; `add-memory` is the lead's call.

## Run
`tests/ui/kit/*.test.js`, `rendered/item-edit-layout`, `rendered/kit-sheet-scrim`: 95 pass. `npm run check` ok, `git diff --check` clean, codemap regenerated.
