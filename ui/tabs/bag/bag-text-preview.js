// The Bag text's preview (H20; H22 Bag v4): one load chip per person ("Rav 32 / 40 · 30 + pack 10"), then each owner's group as a folding
// box, as the Bag will show it after Save: the header coloured by its root (you violet, a companion amber, Place teal) with its tags
// ("base 30", "here" / "not here", "new group") and its count; inside it the carriers and categories as tinted bars indented by level
// ("bag 7 / 10", "mount 25 / 120", "mount 1 / 50, stabled"), each folding on its own, and the rows Item | Qty | Weight | Note with the names indented by level,
// each name with its rarity tag and "armour" or "shield" for what the game reads as such (H26).
// A box keeps its fold while the reader types; a stabled mount starts folded. Above it all the purse as the Save leaves it (H25).

import { h } from '../../kit/dom.js';
import { bagTree } from '../../../modules/inventory/bag-tree.js';
import { bagLoadChips } from './bag-load-chips.js';
import { weightCell } from './weight-cell.js';
import { gearTags } from './gear-tags.js';

const TONE = { carried: 'bt-gc', keep: 'bt-gq', asset: 'bt-gl' };
const TAG = { base: 'bt-ld', away: 'bt-away', here: 'bt-away here', car: 'bt-car', own: 'bt-own' };

const tagsOf = node => [...node.tags.map(tag => h('small', { class: `${TAG[tag.tone] ?? 'bt-car'}${tag.over ? ' over' : ''}` }, tag.text)), node.fresh ? h('small', { class: 'bt-new' }, 'new group') : null];

/**
 * → `{ el, draw(parsed, fresh, loads, purse, weigh) }`. `parsed` is parseBagText's answer; `fresh` the keys of the groups that are new; `loads` textLoads'
 * answer (the chips); `purse` the purse in words ("16 g 5 s 6 c"), '' for none; `weigh` what the lines weigh (bag-weigh.js weighText). `reader` names your group (You when a traveller
 * in `people` has that name); `here` is the scene's place.
 */
export function bagTextPreview({ reader = '', people = [], here = '' } = {}) {
  const el = h('div', { class: 'bt-pv', dataset: { pane: 'preview' } });
  const shut = new Set();
  const seen = new Set();

  // A fold's head and body, kept shut or open by its key.
  function fold(key, head, body) {
    const open = () => !shut.has(key);
    const mark = head.querySelector('b');
    const show = () => {
      head.setAttribute('aria-expanded', String(open()));
      mark.textContent = open() ? '▾' : '▸';
      if (open()) body.removeAttribute('hidden'); else body.setAttribute('hidden', '');
    };
    head.addEventListener('click', () => { if (shut.has(key)) shut.delete(key); else shut.add(key); show(); });
    show();
  }

  const row = item => h('div', { class: 'bt-rw', style: `--lv:${item.level}` },
    h('span', { class: 'bt-nm' }, item.name, gearTags(item)), h('span', { class: 'bt-q' }, String(item.qty)), weightCell(item), h('span', { class: 'bt-d' }, item.note));

  function sub(node, asset) {
    if (!seen.has(node.key)) {
      seen.add(node.key);
      if (asset && node.carrier) shut.add(node.key);
    }
    const head = h('button', { type: 'button', class: node.carrier ? 'bt-sh bt-carrier' : 'bt-sh', style: `--lv:${node.level}` },
      h('b', { 'aria-hidden': 'true' }, '▾'), h('span', null, node.title), ...tagsOf(node), h('em', null, String(node.count)), node.about ? h('span', { class: 'bt-d' }, node.about) : null);
    const body = h('div', { class: 'bt-sbody' }, node.rows.map(row), node.subs.map(child => sub(child, asset)));
    fold(node.key, head, body);
    return h('div', { class: 'bt-sub', dataset: { group: node.key } }, head, body);
  }

  function box(top) {
    const head = h('button', { type: 'button', class: `bt-gh ${TONE[top.kind] ?? 'bt-gc'}` },
      h('b', { 'aria-hidden': 'true' }, '▾'), h('span', null, top.title), ...tagsOf(top), h('em', null, String(top.count)));
    const body = h('div', { class: 'bt-gbody' }, top.rows.map(row), top.subs.map(node => sub(node, top.kind === 'asset')));
    fold(top.key, head, body);
    return h('section', { class: 'bt-grp', dataset: { group: top.key } }, head, body);
  }

  function draw(parsed, fresh = new Set(), loads = [], purse = '', weigh = null) {
    // (a group with nothing in it and no carrier is left out, as the Bag shows it)
    const tops = bagTree(parsed, { reader, people, here, fresh, weigh }).filter(top => top.count || top.subs.length);
    const wallet = purse ? h('div', { class: 'bt-purse' }, h('small', null, 'Purse'), h('b', null, purse)) : null;
    el.replaceChildren(...[wallet, bagLoadChips(loads), ...tops.map(box)].filter(Boolean));
  }

  return { el, draw };
}
