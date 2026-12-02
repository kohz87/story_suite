# PLAN H17 (step a): free-form Bag table, new files and step (b) list

Not committed. Step (a) wrote every new file below (source and tests) and their docs/codemap/jobs.json sentences. No existing file was edited except docs/codemap/jobs.json. Generated maps (docs/codemap*.md, AI-README.md) are NOT regenerated: step (b) runs `npm run codemap` (see the last section).

## Decisions taken in step (a)

1. **Path per definition, groups derived.** `def.path` is an array of up to three level names (absent = the kind's group, `CATEGORY_NAMES[kind]`, so Gear / Food / Goods...). No group registry: a group is the set of items whose path starts with the same levels (`bag-path-tree.js`). Empty groups vanish by themselves. Rename a group = rewrite the levels of every definition inside it (`renameUnder`, done in the draft before Save, so the engine only receives per-definition paths).
2. **Name, description and path belong to the definition; quantity to the stack.** The draft and the plan send a definition's fields once, on its first row that is not deleted (`be-table-plan.js`). The engine's `editTableRow` applies a definition field to the stack's definition, so every stack of it shows it. A rename of a definition that is shared with another stack goes through H10's `renameContainer`, which gives the stack its own copy (existing rule); the sibling row then keeps the old name. Known limit, not fixed.
3. **Additive payload.** `inventory.bagEdit` keeps `moves` as it is and gains a `table` key `{ add, edit, delete }`. The H10 keys `categories` and `containers` still parse as now, so H10's replay tests keep passing. The new window sends `{ table, moves }` only.
4. **Added rows.** A new row is `ref` `r<n>`, its key in the draft `new:r<n>`; its default path is `Goods` (shown); it is stored with no path, so after Save it sits in the kind group `Goods` (defaultDef kind is goods).
5. **Refused, not silently handled:** a name another item has (add and rename), a worn item deleted before it is taken off, a stack above one for an item that does not stack, a path of more than three levels, a level of more than 40 characters, a quantity below 1.
6. **Escape.** `editCell` stops the Escape it handles (reverts the cell); the window's frame closes on any other Escape, dropping the whole draft (H10 rule).
7. **Class prefixes.** Every class is `be-`. No `ad`, `ads`, `banner`, `sponsor`, `promo` names (checked by grep).

## New files (step a) and exports

Engine, `modules/inventory/`:
- `bag-path.js`: `BAG_PATH_DEPTH`, `BAG_SEGMENT_MAX`, `parseBagPath(text)`, `pathText(path)`.
- `bag-path-ops.js`: `pathKey(path)`, `isUnder(path, prefix)`, `renameUnder(path, from, to)`.
- `bag-path-tree.js`: `bagPathTree(rows)` → `{ items, groups }` (the folds `{ name, path, key, items, groups }`).
- `bag-table-model.js`: `pathOfDef(def)`, `bagTableModel(inv, opts)` (bagEditModel plus `defId`, `path`, `desc` per item).
- `bag-table-payload.js`: `parseTable(ctx, value)` → `{ add, edit, delete }` (checked before anything changes; `table` is the key).
- `bag-table-witness.js`: `tableNamed(table)` (stack IDs edited or deleted), `tableDefWitness(def)` (`{ name, desc, path }`).
- `bag-table-add.js`: `addTableRow(ctx, inv, env, row)` → stack ID. Refuses a name another item has.
- `bag-table-row-edit.js`: `editTableRow(ctx, inv, stackId, change)` (`qty`, `name`, `desc`, `path`; returns the stack ID).
- `bag-table-row-delete.js`: `deleteTableRow(ctx, inv, stackId)`. Refuses bound and worn; a left item is refused by `removeContainer` (see gaps).

UI, `ui/tabs/bag/`:
- `be-table-draft.js`: `newTableDraft(model)`, `setRowDraft(draft, key, patch)`, `addRowDraft(draft, row)`, `deleteRowDraft(draft, key)`.
- `be-table-draft-fields.js`: `setRowFieldDraft(draft, key, field, value)`, `renamePathDraft(draft, from, to)`.
- `be-table-plan.js`: `planBagTable(model, draft)` → `{ table, moves }` or null; `destinationOf(key)` (the engine's move shape). Exports 2.
- `be-table-drop.js`: `dropOn(draft, key, target)` (`{ group: [levels] }` or `{ where: key }`).
- `be-table-cell.js`: `editCell({ label, value, onCommit, numeric, allowBlank, ... })` → input.
- `be-table-drag.js`: `attachDrag(el, key)`, `attachDropZone(el, target, onDrop)`.
- `be-table-labels.js`: `choiceLabel(key, item, people)` (a row's caption).
- `be-table-moveto.js`: `groupsNow(draft)`, `moveToPanel({ key, item, qty, model, draft, change, done })` (phone's Move to…).
- `be-table-row.js`: `tableRow(view, { model, draft, change })`.
- `be-table-groups.js`: `visibleViews(model, draft)`, `tableGroups({ model, draft, change })`.
- `be-table-add.js`: `addItemRow({ change })` (the "+ item" form).
- `be-table-body.js`: `tableEditBody(model, draft, change)`.
- `be-table-window.js`: `openTableEdit(model, { doc, host, onSave, onClose })` → `{ close, draft }`. Same contract as H10's `openBagEdit`; `onSave` gets `{ table, moves }`.

CSS: `ui/css/bag-table-edit.css` (34 lines; `.su-root .be-*` rules; its `.be-row` and `.be-head` clash with the H10 `bag-edit.css`, see step b item 14).

Tests (all pass, run with `node --test`):
- `tests/modules/inventory/`: `bag-path.test.js` (4), `bag-path-ops.test.js` (3), `bag-path-tree.test.js` (2), `bag-table-model.test.js` (4), `bag-table-payload.test.js` (4), `bag-table-apply.test.js` (7).
- `tests/ui/tabs/bag/`: `be-table-draft.test.js` (6), `be-table-plan.test.js` (6), `be-table-window.test.js` (2).

Counts: 32 new files, all listed in jobs.json: 31 `.js` (9 engine sources, 13 UI sources, 9 tests) and 1 CSS. Every file is at most 85 lines (the largest is a test); every source file has at most 4 exports (`bag-path.js` and `be-table-draft.js` have 4 or fewer; checked).

## Step (b): existing files to change or delete

Engine, `modules/inventory/`:
1. `bag-edit-payload.js`: `parseBagEdit` returns `table: parseTable(ctx, payload.table)` as well (new key; H10 keys unchanged). Add `table` to the output shape comment.
2. `commands/bag-edit.js`: order inside the Save: guard record; H10 category/container adds (unchanged); `table.add` through `addTableRow(ctx, inv, env, row)` with `refs.set(NEW + row.ref, id)`; `table.edit` through `editTableRow(ctx, inv, idOf(row.stack), row)`; H10 renames/sets/moves as now; `table.delete` via `deleteTableRow` after the moves. Extend the "container removed in this Save cannot take anything" check to `table.delete`. Add table counts to `changed`.
3. `bag-edit-witness.js`: `namedIn` also takes `tableNamed(payload.table)`; the defs map uses `tableDefWitness(def)` in place of `{ name, kind, group, stack, slot }`, keeping `kind`, `stack` and `slot` (the witness is the guard). `bag-edit-guard.js` unchanged.
4. `bag-edit-model.js`: unchanged. `bag-table-model.js` wraps it.
5. `answers.js`: the `inventory.bagEdit` query returns `bagTableModel(inv, { people })` instead of `bagEditModel` (so the window gets `defId`, `path`, `desc`).
6. `state-parts/checks.js`: validate optional `def.path` (array of at most 3 non-blank strings, each at most 40 characters) and `def.desc` (text, at most 120). Reuse `parseBagPath` for the level rules.
7. Bag display groups (path must show in the ordinary Bag, or Save looks like it did nothing):
   - `container-tree.js` line 8 `groupOf` and lines 23/40: group loose items by `pathOfDef(def)` (first level) with `bagPathTree` for the levels below, instead of `categoryOf`/`categoryList`. Keep the box (container) nesting as it is.
   - `bag-groups.js`: the loose-items kind nodes become path nodes (type `path`, levels below the top).
   - `ui/select/bag-groups.js`: titles of path nodes from `name`; the `names` map from `inv.groups` is no longer needed for path nodes.
   - `ui/tabs/bag/bag-group.js`: treat type `path` like `top` in `bodyOf`/`childrenOf` (folds up to three levels, then rows).
   - Tests that assert the H10 category titles (`tests/ui/select`, `tests/modules/inventory/bag-groups.test.js`, `bag-categories*.test.js`, `bag-container*.test.js`) must be updated where the title source changes; run them and report.
8. H10 category and container engine files (`bag-categories.js`, `bag-categories-edit.js`, `bag-containers-edit.js`, `bag-moves.js`, `bag-edit-model.js`, `bag-edit-where.js` used by new code): keep. `bag-edit-where.js` is imported by the new plan and moveto code (`keyOf`, `whereOf`, `choicesOf`).
9. `slice.js`, `state.js`, `state-parts/checks.js` (the `inv.groups` validation): keep for the H10 keys; add the `def.path` check only.

UI, `ui/`:
10. `ui/tabs/bag/bag-edit-window.js`: delete, or make it re-export `openTableEdit` as `openBagEdit`. Recommended: change its callers instead.
11. `ui/shell/tab-views.js` (`onBagEdit`): open `openTableEdit` (from `ui/tabs/bag/be-table-window.js`) with the model from the `inventory.bagEdit` query, `onSave` sending `{ table, moves }` as `inventory.bagEdit`.
12. Delete the H10 window UI (they are replaced; no imports left after 10 and 11): `ui/tabs/bag/bag-edit-body.js`, `bag-edit-categories-ui.js`, `bag-edit-containers-ui.js`, `bag-edit-draft.js`, `bag-edit-draft-boxes.js`, `bag-edit-draft-cats.js`, `bag-edit-draft-places.js`, `bag-edit-items-ui.js`, `bag-edit-window.js`. Keep `bag-edit-frame.js` (used by the new window) and `bag-edit-where.js` (used by the new code).
13. Delete their tests (the H10 window): `tests/ui/tabs/bag/bag-edit-draft.test.js`, `bag-edit-window.test.js`, `bag-edit-window-edits.test.js`. Keep the engine tests (`tests/modules/inventory/bag-edit*.test.js`): they test the H10 keys, which stay. Replace `tests/modules/inventory/bag-edit.helpers.js` only if needed.
14. `ui/css/bag-edit.css`: delete (its `.be-row`, `.be-head`, `.be-sec`, `.be-txt`, `.be-sel` rules clash with `bag-table-edit.css`), or drop its rules. Then `ui/entry/turn-on.js` STYLES: replace `bag-edit.css` with `bag-table-edit.css`; `tests/ui/st-entry.test.js` stylesheet count stays 32 if it is one-for-one (check).
15. `ui/dev/harness.html` and `ui/fixtures/bag-table.js`: the sample `edit` model gains `defId`, `path` (array) and `desc` per item, and `containers`/`places` as now.
16. `ui/select/build.js`: passes `edit` for the Bag view; check it still matches (the model shape is a superset).

Docs and history:
17. `CHANGELOG.md`: one player line (about 200 characters, no ids, paths or test names), e.g. "The Bag Edit is now one table: edit names, amounts and descriptions in place, type any category (up to three levels), and drag items between groups, containers, worn and left-at places." Detail in `docs/history/CHANGELOG-detail.md`.
18. `docs/codemap/jobs.json`: remove the entries of deleted H10 files (items 12-13), keep the new ones.

Prompt and golden: `modules/inventory` prompt code does not read categories or groups (grep of modules/core/ui: only the bag display and container tree use them). Expect the golden unchanged; confirm with `tests/suite/static-prompt.golden.json` (no WRITE_GOLDEN). If a prompt line changes, list the keys in REPORT.md.

## Codemap (step b must do this)

Step (a) did not run `npm run codemap`: it rewrites generated files (docs/codemap*.md, AI-README.md), which the brief excludes. `npm run check` currently stops at "docs/codemap.md is stale: run npm run codemap", with every earlier check passing (the no-tracked-deps, one-manifest, changelog-lines, css-imports, removed-exports, core-module-refs, globals-gate and size checks all pass). Step (b): run `npm run codemap`, then `npm run check`.

## Gaps and open points (for step b or the reviews)

- **Delete of a left-at item is refused** (`removeContainer` says "Pick it up before removing it"). Options: the UI hides Delete for a left row and says to move it first, or the plan sends a move to carried ahead of the delete in the same Save (moves run before deletes; check whether `pickUpAt` keeps the stack ID). Recommend the second; not done in (a).
- **Drop on "Worn" for a non-gear item** is refused by the engine's equip rule. The drop target should be hidden or refused in the UI (not done).
- **Replica and visual check not done.** No Edit-window mock exists in `scratch/design/play-strip/`; the closest is the Bag tab. Step (b): render at 390 and 1280, dark and light, against the Bag tab mock and the H10 harness; list the remaining differences.
- **Not unit-tested in (a):** the render of rows and the groups' folding (only the body's structure is tested), the drag (needs the browser: `dragstart`/`drop` by playwright), Escape behaviour of the window, and the refusal path of Save (the window keeps open with the message). Cover them in step (b) through `tests/ui/tabs/bag` and the harness.
- **Shared definitions:** renaming one row of a shared definition splits it (H10's copy rule), so the other row keeps the old name. Decide whether to keep it.
- **Old H10 data:** the owner restarts the game, so existing `def.group` values and `inv.groups` are read as now (display may show them until step b switches the display to paths). Nothing reads `inv.groups` for paths.
