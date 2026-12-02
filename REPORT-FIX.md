# REPORT-FIX (H10, Bag Edit window): round 3
Lead notes (reviews/H10-lead.md) say: fix reviews/H10-check.md; merge origin/next first. Reviews H10-1/H10-2 (11 findings) were fixed in the earlier round (REPORT-FIX-prev-1103.md); the check confirmed 10 and found two things left.

Merged origin/next (it already carried the earlier H10 merge). Lane H11's shared edit window is NOT on origin/next (only the You tab's own edit-window.js and the Bag's bag-edit-frame.js exist), so the Bag Edit window was not moved.

1. **Check finding 1 (major): story-given empty containers not listed: fixed.** `isBox` in `modules/inventory/bag-edit-model.js` is now `def.box === true || bagLike(def, defCarry(def) ?? 0)`, the game's own "is a bag" rule (wider noun list, no stack condition). An empty story Pouch / Leather backpack (stacking, goods) is listed. Test: `bag-edit-model.test.js`.
2. **Check finding 2 (minor): clearing a name saved the last letter typed: fixed.** Draft rows keep `was` (the name at open); an empty name in `renameCategoryDraft` / `renameContainerDraft` restores it, so Save sends no rename. Test in `bag-edit-window-edits.test.js` (types Pac, Pa, P, "" and Big, B, "" then Save: nothing sent).

Earlier findings 1-11 stay fixed (re-run: tests below pass).

## Run
`node --test tests/modules/inventory/bag-edit*.test.js tests/ui/tabs/bag tests/ui/select`: 444 pass, 0 fail. `npm run check` ok; `git diff --check` clean. Codemap up to date (no files added).
