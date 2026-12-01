// Builds the dossier's frame controls: the header (NPC DOSSIER, the name, Close; ‹ Dossier while the relationship map is open) and the portrait column's More menu.
import { h } from '../../../kit/dom.js';
import { can } from '../../../runtime/can.js';

// Edit and Refresh have their own buttons beside More; `map` is the relationship map, a view of its own.
export const MENU = Object.freeze([
  ['portrait', 'Portrait', 'view, upload or generate'], ['inspect', 'Inspector', 'this person’s records'], ['map', 'Relationship map', 'who is tied to whom'],
  ['add-memory', 'Add a memory', 'something to remember'], ['party-add', 'Add to party', 'ask them along'],
  ['merge', 'Merge', 'fold a duplicate into this person'], ['delete', 'Delete', 'remove this person and their records'],
]);

/** Builds the header for dossier `d`. opts = { map (the relationship map is open), onBack() (back to the dossier from the map), onClose() }. */
export function dossierBar(d, { map = false, onBack, onClose } = {}) {
  // (a control that is not there is left out, not drawn as the text "null")
  return h('header', { class: 'dbar' }, [
    h('span', { class: 'k' }, 'NPC DOSSIER'),
    h('span', { class: 'nm2' }, d.name),
    h('span', { class: 'sp' }),
    map ? h('button', { type: 'button', class: 'dback', dataset: { act: 'back' }, onClick: () => onBack?.() }, '‹ Dossier') : null,
    h('button', { type: 'button', class: 'xbtn', 'aria-label': 'Close', dataset: { act: 'close' }, onClick: () => onClose?.() }, h('span', { 'aria-hidden': 'true' }, '✕')),
  ].filter(Boolean));
}

// What each item needs from the port; Add to party instead needs a join card on a living person.
const NEEDS = { 'add-memory': 'npc.memory.add' };

/**
 * Builds the More menu. opts = { ctx, join (this person may be added to the party), sure (Delete asked once), onPick(id) }. It lists only what the port answers
 * (`can`), the relationship map, and Add to party when `join`; Delete asks twice.
 */
export function dossierMenu({ ctx = {}, join = false, sure = false, onPick } = {}) {
  const items = MENU.filter(([id]) => (id === 'map' ? true : id === 'party-add' ? join : can(ctx, NEEDS[id] ?? `npc.${id}`)));
  return h('div', { class: 'menu', role: 'menu' }, items.map(([id, label, hint]) => {
    const confirm = id === 'delete' && sure;
    return h('button', { type: 'button', role: 'menuitem', class: id === 'delete' ? 'dng' : null, dataset: { act: id }, onClick: () => onPick?.(id) },
      h('b', null, confirm ? 'Tap again to delete' : label), h('small', null, confirm ? 'this cannot be undone' : hint));
  }));
}
