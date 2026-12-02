// The free-form table's folding groups (H17): the rows the draft has (deleted ones left out, rows added in this Save in), grouped by their
// category path (bag-path-tree.js). A group's title is its name, an input: renaming it renames it for every item in it, and an empty group is
// not drawn. A group's header takes a drop (its path becomes the row's). Pure drawing over the draft.

import { h } from '../../kit/dom.js';
import { foldBlock } from '../../kit/fold-block.js';
import { editCell } from './be-table-cell.js';
import { attachDropZone } from './be-table-drag.js';
import { tableRow } from './be-table-row.js';
import { renamePathDraft } from './be-table-draft-fields.js';
import { dropOn } from './be-table-drop.js';
import { bagPathTree } from '../../../modules/inventory/bag-path-tree.js';
import { pathOfDef } from '../../../modules/inventory/bag-table-model.js';

/** The rows the draft shows: `{ key, name, qty, desc, path, where, item }` for each live item and each added row (path Goods when none). */
export function visibleViews(model, draft) {
  const live = model.items.filter(item => draft.rows[item.stack] && !draft.rows[item.stack].deleted).map(item => {
    const row = draft.rows[item.stack];
    const def = draft.defs[row.def];
    return { key: item.stack, name: def.name, qty: row.qty, desc: def.desc, path: def.path, where: row.where, item: { ...item, qty: row.qty } };
  });
  const added = draft.added.map(row => ({
    key: `new:${row.ref}`, name: row.name, qty: row.qty, desc: row.desc, path: row.path.length ? row.path : pathOfDef({ kind: 'goods' }), where: row.where,
    item: { stack: `new:${row.ref}`, boxes: [], kind: null, qty: row.qty, holds: 0, worn: null, place: null },
  }));
  return [...live, ...added];
}

function countOf(node) {
  return node.items.length + node.groups.reduce((sum, group) => sum + countOf(group), 0);
}

/** The draft's folding groups and top rows as elements, in the table's order. `ctx` = { model, draft, change }. */
export function tableGroups(ctx) {
  const { draft, change } = ctx;
  const tree = bagPathTree(visibleViews(ctx.model, draft));
  const drawRow = view => tableRow(view, ctx);
  const drawGroup = node => {
    const title = editCell({ label: `Group ${node.name}`, value: node.name, className: 'be-cell be-cell-group', maxlength: '40',
      onCommit: text => change(now => renamePathDraft(now, node.path, [...node.path.slice(0, -1), text]), true) });
    const fold = foldBlock({ title, count: countOf(node), key: `be.${node.path.join('/')}`, body: [...node.items.map(drawRow), ...node.groups.map(drawGroup)] });
    fold.classList.add('be-group');
    attachDropZone(fold.querySelector('summary'), { group: node.path }, (key, target) => change(now => dropOn(now, key, target), true));
    return fold;
  };
  return [...tree.items.map(drawRow), ...tree.groups.map(drawGroup)];
}
