// The "default changed" notice: a release changed the built-in text of a block the reader wrote their own for. Both texts show; Keep mine or Use new.
import { h } from '../../kit/dom.js';

/** The notice for `row` (a stale row from promptBlocksView). Keep mine keeps the reader's text; Use new sends the new built-in one instead. */
export function renderStaleNotice(row, state) {
  return h('div', { class: 'pb-stale', role: 'status', dataset: { stale: row.id } },
    h('b', 'The built-in text changed in this release'),
    h('div', { class: 'pb-two' },
      h('div', null, h('small', 'Your text'), h('div', { class: 'pb-text' }, row.raw)),
      h('div', null, h('small', 'New built-in text'), h('div', { class: 'pb-text' }, row.defaultRaw))),
    h('div', { class: 'pb-acts' },
      h('button', { type: 'button', class: 'btn2', disabled: state.busy, onClick: () => state.keep(row.id, row.source) }, 'Keep mine'),
      h('button', { type: 'button', class: 'btn2', disabled: state.busy, onClick: () => state.useNew(row.id, row.source) }, 'Use new')));
}
