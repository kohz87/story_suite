// The Bag text's preview (H20): each group of the text as a folding box, as the Bag will show it after Save: the header coloured by its root
// (Equipment amber, Carried violet, In a bag blue, Left at teal), "new group" on a group the Bag does not have yet, the item count, and the
// rows Item | Qty | Note. A box keeps its fold while the reader types.

import { h } from '../../kit/dom.js';

const TONE = { carried: 'bt-gc', in: 'bt-gb', worn: 'bt-gq', keep: 'bt-gq', left: 'bt-gl' };

// The words a group's header shows: its root and path joined by "›".
function labelOf(group, reader) {
  const root = group.root;
  const head = root.kind === 'carried' ? ['Carried'] : root.kind === 'in' ? [`In ${root.bag}`] : root.kind === 'worn' ? ['Equipment', reader || 'You']
    : root.kind === 'keep' ? ['Equipment', root.person.name] : ['Left at', root.place];
  return [...head, ...group.path].join(' › ');
}

/**
 * → `{ el, draw(parsed, fresh) }`. `parsed` is parseBagText's answer (its groups are drawn; one with no items is left out); `fresh` the keys
 * of the groups that are new. `reader` names your Equipment group.
 */
export function bagTextPreview({ reader = '' } = {}) {
  const el = h('div', { class: 'bt-pv', dataset: { pane: 'preview' } });
  const shut = new Set();

  function box(group, fresh) {
    const head = h('button', { type: 'button', class: `bt-gh ${TONE[group.root.kind]}`, 'aria-expanded': shut.has(group.key) ? 'false' : 'true' },
      h('b', { 'aria-hidden': 'true' }, shut.has(group.key) ? '▸' : '▾'),
      h('span', null, labelOf(group, reader)),
      fresh.has(group.key) ? h('small', { class: 'bt-new' }, 'new group') : null,
      h('em', null, String(group.items.length)));
    const rows = group.items.map(item => h('div', { class: 'bt-rw' }, h('span', null, item.name), h('span', { class: 'bt-q' }, String(item.qty)), h('span', { class: 'bt-d' }, item.note)));
    const body = h('div', { class: 'bt-gbody', hidden: shut.has(group.key) }, rows);
    head.addEventListener('click', () => {
      if (shut.has(group.key)) shut.delete(group.key); else shut.add(group.key);
      const open = !shut.has(group.key);
      head.setAttribute('aria-expanded', String(open));
      head.querySelector('b').textContent = open ? '▾' : '▸';
      if (open) body.removeAttribute('hidden'); else body.setAttribute('hidden', '');
    });
    return h('section', { class: 'bt-grp', dataset: { group: group.key } }, head, body);
  }

  function draw(parsed, fresh = new Set()) {
    // (two headers of the same group are one box, as the Bag shows them)
    const merged = new Map();
    for (const group of parsed?.groups ?? []) {
      if (!group.items.length) continue;
      if (merged.has(group.key)) merged.get(group.key).items.push(...group.items);
      else merged.set(group.key, { ...group, items: [...group.items] });
    }
    el.replaceChildren(...[...merged.values()].map(group => box(group, fresh)));
  }

  return { el, draw };
}
