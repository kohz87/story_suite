// Draws the Packs page's pack list: one row per installed pack (name, version, kind, size, up to date or update ready), Remove with its question, and Import a pack.
import { h } from '../kit/dom.js';

/** The Remove question under a row: its words, and the two answers. */
function removeQuestion(pack, ctx) {
  return h('div', { class: 'cfm' }, h('b', `Remove ${pack.name}?`),
    h('small', 'Its content leaves the game. Stories already told keep what they used from it.'),
    h('span', { class: 'ctl' },
      h('button', { type: 'button', class: 'btn2 dng', onClick: () => { ctx.setAsking?.(''); ctx.act?.('packs.remove', pack.id); } }, 'Remove'),
      h('button', { type: 'button', class: 'btn2', onClick: () => ctx.setAsking?.('') }, 'Keep it')));
}

/** One row for a pack, and under it the Remove question when this row asked. */
function packRow(pack, ctx) {
  const asking = ctx.asking === pack.id;
  const status = pack.status === 'update ready' ? `update ready${pack.updateVersion ? ` (${pack.updateVersion})` : ''}` : 'up to date';
  const row = h('div', { class: 'srow', dataset: { pack: pack.id } },
    h('span', { class: 'lb' },
      h('b', `${pack.name}${pack.version ? ` ${pack.version}` : ''}`),
      h('small', [pack.kind, pack.size, status].filter(Boolean).join(' · ')),
      pack.problem ? h('small', `Not usable: ${pack.problem}`) : null),
    h('span', { class: 'ctl' }, h('button', { type: 'button', class: 'btn2 dng', onClick: () => ctx.setAsking?.(asking ? '' : pack.id) }, 'Remove')));
  return [row, asking ? removeQuestion(pack, ctx) : null];
}

// The picked files go to `act('packs.import', files)`: a pack.json with its images, or one .zip.
function importButton(ctx) {
  const file = h('input', { type: 'file', multiple: true, accept: '.json,application/json,.zip,application/zip,.webp,.png,.jpg,.jpeg,image/webp,image/png,image/jpeg', style: { display: 'none' }, 'aria-label': 'Pack file' });
  file.addEventListener('change', () => ctx.act?.('packs.import', Array.from(file.files ?? [])));
  return [h('button', { type: 'button', class: ['btn2', 'pri'], onClick: () => file.click() }, 'Import a pack'), file];
}

/**
 * `view` = { packs: selectPackRows() output, status: the last import's words or '' }.
 * `ctx` = { act(key, value) (`packs.remove` with the id, `packs.import` with the files), asking: the id whose Remove question is open,
 * setAsking(id) (the page redraws) }. Returns the nodes: the card, the status line and the Import button.
 */
export function renderPackList(view, ctx = {}) {
  const packs = Array.isArray(view?.packs) ? view.packs : [];
  const rows = packs.length
    ? packs.map(pack => packRow(pack, ctx))
    : [h('p', { class: 'fine' }, 'No packs yet. Import one, or use the game that came with the suite.')];
  return [
    h('div', { class: 'sgrp', dataset: { card: 'packs' } }, h('div', { class: 'gt' }, 'Packs'), rows),
    view?.status ? h('div', { class: 'srow wide' }, h('span', { class: 'lb' }, h('b', { role: 'status' }, view.status))) : null,
    h('div', { class: 'srow wide' }, h('span', { class: 'lb' }, h('small', 'Re-import a pack’s zip to update it; a running chat picks up the new world from its next day.')),
      h('span', { class: 'ctl' }, importButton(ctx))),
  ].filter(Boolean);
}
