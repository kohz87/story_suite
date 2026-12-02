# REPORT-FIX (H11, round 2: the 4 findings in H11-check.md, per the lead note)
Merged origin/next first (only conflict: the old REPORT-FIX.md, replaced by this one).

1. **Escape cancelled the newest window on every host (minor): fixed.** `ui/kit/edit-window-registry.js` now keeps one oldest-first list across all hosts; `isTopEditWindow(closer)` is true only for the last window anywhere, so one Escape closes one window. Test: `tests/ui/kit/edit-window-close.test.js` (card root + suite root). Also removed that test file's unused `createBackStack` import.
2. **Bag item spacer drew a rule line (minor): fixed.** `ui/css/edit-window.css`: `.su-root .ew-ov .brow > .grow` is block, no padding, no border (as before the lane), so the setting-row rules no longer apply to the spacer.
3. **Empty 44px gap right of Edit (minor): fixed.** `.su-root .ew-ov .bhact .xgap { display: none }` (the ✕ is in the window header). The sheet-frame use of `.xgap` is unchanged.
4. **More dead CSS (minor): removed** the `.wov` hide rule and the `.sh-body > .qsheet.wsheet` rule in `ui/css/sheet-desk.css` (and the comment sentence about them).

Not touched (per the check's notes): H9's skill Edit stays its own component; light scheme, replica look and the dossier render cannot be checked here; `add-memory` is the lead's call.

## Run
`tests/ui/kit/*.test.js`, `rendered/item-edit-layout`, `rendered/kit-sheet-scrim`: 95 pass. `npm run check` ok, `git diff --check` clean, codemap regenerated.

---

# REPORT-FIX H17

Tests run: tests/modules/inventory, tests/ui/tabs/bag, tests/ui/select, st-entry, scene module test (952 pass). `npm run check` passes. No browser re-check was done (not run in this round), so the focus, space-in-title and column-alignment fixes are untested in a browser.

## Review 1 (H17-1)
1. Shared definition rename (major): FIXED. The engine now renames the definition for every stack of it (a pack definition is copied and all its stacks move to the copy), so name, description and path land on every row, as the table shows. Test added (bag-table-command).
2. Focus lost / folds reopen: FIXED. Cell commits no longer redraw: they change the draft and `be-table-sync.js` updates the other cells of the same item. Fold state is kept in the window (`folds`) across the redraws that remain (group rename, drop, delete, add).
3. Group order differs from the Bag: FIXED. Top groups are sorted with the Bag's order (`byTop`, exported from container-tree.js).
4. Edit window is not the Bag's table (Carried/containers/Equipment/Left as folds): NOT DONE. It would replace the category-path table with the Bag's container layout, a redesign that needs the owner's call. Partial: the drop chips (Carried, Worn, containers, places) now stick to the bottom of the scroll area so no drag past the table is needed. Row height and "Edit / Drop" wording left.
5. Added row with no category shown under Goods but saved elsewhere: FIXED. A new row with no category gets the explicit path Goods, shown and saved the same.
6. Dead code: PARTLY. Removed `group`/`categories` from the Edit model and `extraBoxes`/`extraPlaces` from `choicesOf`. The `categories.*` engine, payload keys, witness `groups` and `inv.groups` checks stay on purpose: H10 reader edits already in saved chats carry those keys, and replay must apply them as before (replay == live).
- H10 minors: confirmed fixed by the reviewer; no change.

## Review 2 (H17-2)
1. Delete of a left item when the same item is carried (major): FIXED. The plan no longer sends a pick-up; the engine deletes a left stack where it lies. Test added.
2. Pack carried as a bag cannot be deleted (major): FIXED. The delete accepts `equipped: 'bag'`, and the plan sends no move for it. Test added.
3. Qty of an added row ignored (major): FIXED. `setRowDraft` handles `new:` keys. Test added.
4. Shared def rename: same as R1-1, FIXED.
5. Focus lost between cells (major): FIXED (R1-2). Enter no longer blurs the cell.
6. Header columns misaligned: FIXED in CSS: header and rows both use a fixed 190px actions column (header got a fourth empty cell). Not measured in a browser.
7. Space in a group title folds it: FIXED as far as code goes (keyup is stopped and its default prevented in the cell). Not verified in a browser.
8. Group renamed with "/": FIXED. The cell refuses it and shows its old name (an `onCommit` answering false reverts the cell).
9. Added row with no category: same as R1-5, FIXED.
10. Button and chip height 26px: FIXED with a rule of higher specificity (`.su-root .gframe .be-acts .btn2`, `.gframe .btn2.be-chip` at 36px).
11. Every edit unfolds all groups: same as R1-2, FIXED.
12. Not the Bag's table: same as R1-4, NOT DONE (see above).
13. Dead code: same as R1-6, PARTLY.
