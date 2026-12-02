// One row of the free-form table (H17): the name, quantity and description as cells you edit in place, where it is (small), Move to… and
// Delete. The row is draggable (desktop). Each change calls `change(next, true)` with the new draft.

import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { editCell } from './be-table-cell.js';
import { attachDrag } from './be-table-drag.js';
import { moveToPanel } from './be-table-moveto.js';
import { setRowDraft, deleteRowDraft } from './be-table-draft.js';
import { setRowFieldDraft } from './be-table-draft-fields.js';
import { choiceLabel } from './be-table-labels.js';

/** The row for `view` ({ key, name, qty, desc, path, where, item }); `ctx` = { model, draft, change }. */
export function tableRow(view, { model, draft, change }) {
  const { key } = view;
  const row = h('li', { class: 'be-row', dataset: { key, where: view.where } });
  const panel = h('div', { class: 'be-move-slot' });
  const close = () => panel.replaceChildren();
  const moveBtn = button({ label: 'Move to…', className: 'be-move-btn', onClick: () => {
    if (panel.childElementCount) close();
    else panel.append(moveToPanel({ key, item: view.item, qty: Number(row.querySelector('.be-cell-qty')?.value) || view.qty, model, draft, change, done: close }));
  } });
  row.append(
    h('div', { class: 'be-c be-name' },
      editCell({ label: `Name of ${view.name}`, value: view.name, className: 'be-cell be-cell-name', cell: `${key}:name`, onCommit: text => change(now => setRowFieldDraft(now, key, 'name', text), false) }),
      h('small', { class: 'be-where' }, choiceLabel(view.where, view.item, model.people))),
    h('div', { class: 'be-c be-q' }, editCell({ label: `Quantity of ${view.name}`, value: view.qty, numeric: true, className: 'be-cell be-cell-qty',
      cell: `${key}:qty`, onCommit: text => change(now => setRowDraft(now, key, { qty: Number(text) }), false) })),
    h('div', { class: 'be-c be-d' }, editCell({ label: `Description of ${view.name}`, value: view.desc, allowBlank: true, className: 'be-cell be-cell-desc',
      placeholder: 'Describe it', cell: `${key}:desc`, onCommit: text => change(now => setRowFieldDraft(now, key, 'desc', text), false) })),
    h('div', { class: 'be-acts' }, moveBtn,
      button({ label: 'Delete', className: 'be-del', onClick: () => change(now => deleteRowDraft(now, key), true) })),
    panel);
  attachDrag(row, key);
  return row;
}
