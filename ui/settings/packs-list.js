// Draws the Packs page's pack rows: one box per installed pack (name, version, what it is, whether it is up to date); a tap opens its actions (use, remove, lorebook, character card).
import { h } from '../kit/dom.js';
import { toggle } from '../kit/controls.js';
import { lorebookRows } from './packs-lorebook.js';
import { cardRows } from './packs-card.js';

/** The Remove question under a row: its words, and the two answers. */
function removeQuestion(pack, ctx) {
  return h('div', { class: 'cfm' }, h('b', `Remove ${pack.name}?`),
    h('small', 'Its content leaves the game. Stories already told keep what they used from it.'),
    h('span', { class: 'ctl' },
      h('button', { type: 'button', class: 'btn2 dng', onClick: () => { ctx.setAsking?.(''); ctx.act?.('packs.remove', pack.id); } }, 'Remove'),
      h('button', { type: 'button', class: 'btn2', onClick: () => ctx.setAsking?.('') }, 'Keep it')));
}

// How the pack is put in use: a world or game is picked (one of each at a time), an older pack is switched on or off.
function useControl(pack, ctx) {
  if (pack.use === 'pick') {
    return h('button', { type: 'button', class: ['btn2', !pack.inUse && 'pri'], dataset: { use: pack.id }, onClick: () => ctx.change?.(`packs.on.${pack.id}`, !pack.inUse) }, pack.inUse ? 'Stop using' : 'Use in this chat');
  }
  if (pack.use === 'switch') {
    return h('span', { class: 'pkon' }, h('span', 'In use'), toggle({ checked: pack.on, label: pack.name, onChange: on => ctx.change?.(`packs.on.${pack.id}`, on) }));
  }
  return null;
}

/** One pack's box, and under it (when open) its actions, the Remove question and its lorebook and card rows. */
function packRow(pack, ctx) {
  const open = ctx.opened?.has(pack.id) === true;
  const asking = ctx.asking === pack.id;
  const status = pack.status === 'update ready' ? `update${pack.updateVersion ? ` ${pack.updateVersion}` : ''} ready` : 'up to date';
  const words = [pack.kind, pack.inUse ? 'in use in this chat' : null].filter(Boolean).join(' · ');
  const head = h('button', { type: 'button', class: 'pkhead', 'aria-expanded': String(open), onClick: () => ctx.toggleOpen?.(pack.id) },
    h('span', { class: 'pkt' },
      h('span', { class: 'pkn' }, h('b', pack.name), pack.version ? h('small', ` ${pack.version}`) : null),
      h('span', { class: 'pkw' }, `${words} · `, h('span', { class: 'pkd' }, [pack.detail, pack.size].filter(Boolean).join(' · '))),
      pack.problem ? h('span', { class: 'pkbad' }, pack.problem) : null),
    pack.problem ? null : h('span', { class: ['pkst', pack.status === 'update ready' && 'up'] }, status));
  const body = open ? [
    h('div', { class: 'pkacts' }, useControl(pack, ctx),
      h('button', { type: 'button', class: 'btn2 dng', onClick: () => ctx.setAsking?.(asking ? '' : pack.id) }, 'Remove')),
    asking ? removeQuestion(pack, ctx) : null,
    pack.lorebook ? lorebookRows(pack.lorebook, ctx) : null,
    pack.card ? cardRows(pack.card, ctx) : null,
  ] : null;
  return h('div', { class: 'pkbox', dataset: { pack: pack.id } }, head, body);
}

const MARK = { error: ['pairerr', 'Problem', '✕'], warning: ['needbad', 'Warning', '!'] };

// The world's suggested game, and where the world and the game in use do not fit.
function pairingBlock(pairing, ctx) {
  if (!pairing) return null;
  const { suggest, lines } = pairing;
  const card = suggest && !ctx.kept ? h('div', { class: ['cfm', 'rec'] }, h('b', `This world suggests ${suggest.game}`),
    h('small', suggest.installed ? `Made for ${pairing.worldName}: its calendar, money and rank. Any game works with any world.` : `It is not installed. Import it to use it; ${pairing.worldName} plays with any game.`),
    h('span', { class: 'ctl' }, suggest.installed ? h('button', { type: 'button', class: ['btn2', 'pri'], onClick: () => ctx.change?.(`packs.on.${suggest.id}`, true) }, 'Use it') : null,
      h('button', { type: 'button', class: 'btn2', onClick: () => ctx.setKept?.(true) }, 'Keep mine'))) : null;
  const notes = lines.length ? h('div', { class: 'pkpair', role: 'status' },
    lines.map(line => h('small', h('span', { class: MARK[line.level][0] }, h('span', { 'aria-label': MARK[line.level][1] }, MARK[line.level][2]), ` ${line.text}`))),
    h('small', 'Play goes on: only these parts are switched off. Each is also listed under Diagnostics.')) : null;
  return [card, notes];
}

/** The picked files go to `act('packs.import', files)`: a pack.json with its images, or one .zip. */
export function importButton(ctx) {
  const file = h('input', { type: 'file', multiple: true, accept: '.json,application/json,.zip,application/zip,.webp,.png,.jpg,.jpeg,image/webp,image/png,image/jpeg', style: { display: 'none' }, 'aria-label': 'Pack file' });
  file.addEventListener('change', () => ctx.act?.('packs.import', Array.from(file.files ?? [])));
  return [h('button', { type: 'button', class: ['btn2', 'pri', 'pkimport'], onClick: () => file.click() }, 'Import a pack'), file];
}

/**
 * `view` = { packs: the pack rows (ui/select/packs.js), pairing?, status: the last import's { text, errors } or null }.
 * `ctx` = { act(key, value), change(key, on), opened: Set of open rows, toggleOpen(id), asking: the id whose Remove question is open, setAsking(id),
 * kept, setKept(bool), and the lorebook and card rows' state (packs-lorebook.js, packs-card.js) }. Returns the nodes under the page's heading.
 */
export function renderPackList(view, ctx = {}) {
  const packs = Array.isArray(view?.packs) ? view.packs : [];
  const rows = packs.length
    ? packs.map(pack => packRow(pack, ctx))
    : [h('p', { class: 'fine' }, 'No packs yet. Import one, or use the game that came with the suite.')];
  const status = view?.status?.text ? h('div', { class: 'pkstatus' }, h('b', { role: 'status' }, view.status.text), (view.status.errors ?? []).map(error => h('small', error))) : null;
  return [status, h('div', { class: 'gsh' }, 'World and rules packs'), pairingBlock(view?.pairing, ctx), h('div', { class: 'pklist', dataset: { card: 'packs' } }, rows)].flat().filter(Boolean);
}
