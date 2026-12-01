// The Bag "+ Add" form's gear fields (Kind = Equipment): Slot and Rarity (the starting kit's only), and what Add sends.
import { h } from '../../kit/dom.js';
import { GEAR } from '../../../modules/inventory/gear.js';
import { STRINGS } from '../../../core/strings.js';

const cap = text => text[0].toUpperCase() + text.slice(1);
const field = (label, control) => h('label', { class: 'ef' }, label, control);

/** What the fields join to the inventory.add payload: the slot picked, and the rarity above Common while the starting kit is open. */
export function gearAddPlan({ kit = false, slot = '', rarity = 'common' } = {}) {
  return { ...(slot ? { slot } : {}), ...(kit && rarity !== 'common' ? { rarity } : {}) };
}

/** Builds the Slot and Rarity fields. Returns { el, plan() }. */
export function gearAddFields({ kit = false } = {}) {
  const slot = h('select', { 'aria-label': 'Slot' }, [h('option', { value: '' }, 'From the name'), ...GEAR.slots.map(s => h('option', { value: s }, cap(s)))]);
  slot.value = '';
  const rarity = kit
    ? h('select', { 'aria-label': 'Rarity' }, GEAR.rarities.map(r => h('option', { value: r }, cap(r))))
    : h('span', { class: 'gadd-fixed', dataset: { rarity: 'fixed' } }, 'Common');
  if (kit) rarity.value = 'common';
  const el = h('div', { class: 'gadd', dataset: { gear: 'add' } },
    field('Slot', slot),
    field('Rarity', rarity),
    kit ? null : h('p', { class: 'fine', dataset: { why: 'rarity' } }, STRINGS.editMessages.kitClosed));
  return { el, plan: () => gearAddPlan({ kit, slot: slot.value, rarity: kit ? rarity.value : 'common' }) };
}
