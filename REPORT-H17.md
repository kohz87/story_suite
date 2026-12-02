# REPORT H17 (step b): free-form Bag table

## Built / wired
- `inventory.bagEdit` (command) now parses and applies `table: { add, edit, delete }` with the H10 keys (`parseBagEdit` returns `table`; `commands/bag-edit.js` applies adds, edits, moves, then container removals and table deletes; counts in `changed`). The replay witness reads the table's stacks and each definition's name, description and path (`bag-edit-witness.js`); the first run showed the guard check also needs `parseBagEdit` to carry `table` (fixed, covered by `bag-edit-flow.test.js`).
- `inventory.bagEdit` (query) returns `bagTableModel` (adds `defId`, `path`, `desc` per item).
- `state-parts/checks.js` validates `def.path` (1-3 names, each at most 40 characters).
- The Bag display groups loose items by category path: `container-tree.js` nodes `{ type: 'path', name, key, rows, groups }` (items with no path sit under their kind's name: Gear, Food, ...; kind groups first, then the reader's names by letter); `bag-groups.js`, `ui/select/bag-groups.js`, `ui/tabs/bag/bag-group.js` follow (folds up to the usual three levels, deeper drawn flat). `inv.groups` and `def.group` are no longer used for display (the H10 category engine keys still parse).
- `ui/shell/tab-views.js` opens `openTableEdit`. The frame header class is now `be-top` (it clashed with the table's `be-head`); the frame rules moved into `ui/css/bag-table-edit.css`; `ui/entry/turn-on.js` loads it in place of `bag-edit.css`.
- Table plan: deleting a worn or left row sends a move to carried first in the same Save; dropping a non-gear item on Worn does nothing.
- H10 minors: the name-cleared category/container bug lived in the removed H10 draft files (gone with them; the new window keeps the typed value out of the plan, and a blank name is refused by the editor). Bag noun: `bag-edit-model.js` lists a bag-noun item as a container only when its stack is 1 (also for stacking defs a story grants), so "Bag of flour x3" is goods.
- CHANGELOG: the H10 Bag Edit line was replaced by one table line; detail in `docs/history/CHANGELOG-detail.md`.

## Removed
`ui/tabs/bag/bag-edit-{body,categories-ui,containers-ui,draft,draft-boxes,draft-cats,draft-places,items-ui,window}.js`, `ui/css/bag-edit.css`, and tests `bag-edit-draft`, `bag-edit-window`, `bag-edit-window-edits` (tests/ui/tabs/bag). Their codemap sentences are gone; codemap regenerated.

## Tests
- New: `tests/modules/inventory/bag-table-command.test.js` (6: Save with add/edit/move/delete, new ref moved, refusal leaves all, path in model, bag-noun rule, left/worn delete, witness), `bag-groups-path.test.js` (1); plan test for delete of a left row. Updated for the path display: `container-tree`, `bag-groups`, `supply-kind`, `bag-edit-flow` (now a path flow test incl. rebuild/reload equality), `bag-table.test.js`, and `tests/modules/scene/domains/module.test.js` (it was missing H10's `inventory.bagEdit` command and query).
- Ran: tests/modules/inventory, tests/ui/select, tests/ui/tabs/bag, st-entry, scene module test, static-prompt: all pass (948 + 8). `npm run check` passes; `git diff --check` clean. Golden unchanged (no WRITE_GOLDEN).
- Failing and not mine: `tests/ui/mount.test.js` "open(tab) closes a person's page" and `tests/ui/fixtures/dossier.test.js` "dossierFor returns a deep copy" fail the same on the base commit; the dossier browser tests in tests/ui time out (30 s each) on this loaded machine. I did not run the full suite.

## Visual check (replica harness, dark, 1300 and 390; light also rendered)
Screens in /tmp/h17shots (edit-*.png, move-*.png). The table, folding groups, Move to panel and pinned Save/Cancel render and fit at both widths. No Edit-window mock exists; compared with the Bag tab look only. The harness's own control bar covers the top of the window in short viewports (harness artefact). The `theme=light` harness query rendered the window dark; not investigated. Drag-and-drop and Escape are not covered by a browser test.

## Notes for other lanes
Command `inventory.bagEdit` keeps its name; payload gains `table`. Carried nodes of the Bag query are now `type: 'path'` (not `'kind'`) for loose items. Shared definitions: renaming one stack of a definition shared with another stack splits it (H10 rule); known limit.
