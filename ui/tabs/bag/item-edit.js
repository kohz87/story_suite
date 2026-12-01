// Builds the item sheet's Edit form (name, count, description, the container it is in, the reader's note; weight of any item and soak of armour when RPG is on; rarity of a hand-made piece; slot of gear no cast member holds;
// Carries, what the item adds to carrying, with gear on; Kind, to mark any item but gear as a supply or take the mark off, or to turn the story's goods into gear and back) and the patch Save sends to inventory.edit (Carries goes to inventory.carry).
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { carryField } from './carry-field.js';

const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const SLOTS = ['weapon', 'body', 'off-hand', 'head', 'cloak', 'feet', 'accessory'];
// The Bag's kinds that can become a supply, with the engine's word for each.
const KINDS = { use: ['consumable', 'Use'], supply: ['supply', 'Supplies'], goods: ['goods', 'Goods'], material: ['material', 'Materials'], quest: ['quest', 'Quest'] };
const GEAR_KIND = ['equipment', 'Gear'];
const ownKind = item => (item.kind === 'gear' ? GEAR_KIND : KINDS[item.kind])?.[0];
// What Kind offers, the engine's rule: the item's own kind and Supplies; for a supply, also the kind it came from (goods for one made a supply). With RPG on, the story's goods
// may also be made gear, and its gear goods (`kindEdit`); other gear has no Kind here.
function kindChoices(item, rpg) {
  const correct = rpg && item.kindEdit === true;
  if (item.kind === 'gear') return correct ? [GEAR_KIND, KINDS.goods] : [];
  if (!KINDS[item.kind]) return [];
  return [KINDS[item.kind], item.kind === 'supply' ? KINDS[item.wasKind] ?? KINDS.goods : KINDS.supply, ...(correct && item.kind === 'goods' ? [GEAR_KIND] : [])];
}
// What a story piece's correction costs, said under the form.
const KIND_NOTE = { gear: 'Made goods, it loses its slot and bonus. Made gear again, it is Common with no bonus.', goods: 'Made gear, it is Common with no bonus.' };
const countOf = item => (Number.isInteger(item.count) ? item.count : item.qty);
const rarityOf = item => item.realRarity ?? item.rarity;
const cap = text => text[0].toUpperCase() + text.slice(1);

// What one unit weighs (any item the engine gave a weight); the soak of a piece whose slot protects (the engine says how much it may give: `soakMax`).
const hasWeight = item => Number.isInteger(item.weight);
const hasSoak = item => item.kind === 'gear' && Number.isInteger(item.soakMax) && item.soakMax > 0;

const field = (label, control) => h('label', { class: 'ef' }, label, control);

/** The inventory.edit payload for the changed fields only; null when nothing changed. A count change sends `group` so unstacked pieces are counted together. */
export function itemPatch(item, values, rpg = false) {
  const patch = {};
  const name = (values.name ?? '').trim();
  if (name && name !== item.name) patch.name = name;
  const qty = Number(values.qty);
  if (values.qty !== '' && Number.isInteger(qty) && qty >= 1 && qty !== countOf(item)) Object.assign(patch, { qty, group: true });
  const desc = values.desc?.trim();
  if (desc !== undefined && desc !== (item.desc ?? '')) patch.desc = desc;
  if (values.container !== undefined && values.container !== (item.inside ?? '')) patch.container = values.container;
  const note = (values.note ?? '').trim();
  if (note !== (item.note ?? '').trim()) patch.note = note;
  if (values.kind && ownKind(item) && values.kind !== ownKind(item)) patch.kind = values.kind;
  // (the kind the item will have: Slot and Soak go only with gear)
  // (what the item will be after this Save: a goods item whose Kind went to Gear and back sends no hidden Slot)
  const staysGear = patch.kind ? patch.kind === 'equipment' : item.kind === 'gear';
  if (rpg && hasWeight(item)) {
    const weight = Number(values.weight);
    if (values.weight !== '' && values.weight !== undefined && Number.isInteger(weight) && weight >= 0 && weight !== item.weight) patch.weight = weight;
  }
  if (rpg && hasSoak(item) && staysGear) {
    const soak = Number(values.soak);
    if (values.soak !== '' && values.soak !== undefined && Number.isInteger(soak) && soak >= 0 && soak !== (item.soak ?? 0)) patch.soak = soak;
  }
  if (rpg && item.hand && values.rarity && values.rarity !== rarityOf(item)) patch.rarity = values.rarity;
  if (rpg && (item.hand || item.slotEdit || item.kindEdit) && staysGear && values.slot !== undefined && values.slot !== (item.slot ?? '')) patch.slot = values.slot;
  return Object.keys(patch).length ? { stack: item.stack, ...patch } : null;
}

/**
 * Builds the form; `onSave(payload, carry)` returns a result (`{ ok:false, message }` shows inline): `payload` the inventory.edit patch or null, `carry` the new Carries or null
 * (unchanged). `onCancel()` changes nothing. Weight shows for any item and Soak for armour, with RPG on; Rarity only for a hand-made piece, Slot for it and any gear with `slotEdit`; Carries whenever gear.view
 * gave the item's carry (read-only with `carryWhy`, the engine's reason).
 */
export function itemEditForm(item, { rpg = false, onSave, onCancel } = {}) {
  const name = h('input', { type: 'text', value: item.name });
  const qty = h('input', { type: 'number', min: '1', step: '1', value: String(countOf(item)) });
  const desc = h('input', { type: 'text', maxlength: '120', value: item.desc ?? '', placeholder: 'What it is', dataset: { field: 'desc' } });
  const note = h('textarea', { rows: 2, value: item.note ?? '', placeholder: 'No note' });
  const box = item.boxes ? h('select', { dataset: { field: 'container' } }, [h('option', { value: '', selected: !item.inside }, 'None'), ...item.boxes.map(b => h('option', { value: b.stack, selected: b.stack === item.inside }, b.name))]) : null;
  if (box) box.value = item.inside ?? '';
  const kinds = kindChoices(item, rpg);
  const kind = kinds.length ? h('select', { dataset: { field: 'kind' }, onChange: () => matchKind() }, kinds.map(([value, label]) => h('option', { value, selected: value === ownKind(item) }, label))) : null;
  if (kind) kind.value = ownKind(item);
  const correct = rpg && item.kindEdit === true;
  const gear = rpg && item.hand === true && item.kind === 'gear';
  const rarity = gear ? h('select', null, RARITIES.map(r => h('option', { value: r, selected: r === rarityOf(item) }, cap(r)))) : null;
  if (rarity) rarity.value = rarityOf(item);
  const slotWords = item.slot && !SLOTS.includes(item.slot) ? [...SLOTS, item.slot] : SLOTS;
  const slot = gear || (rpg && item.slotEdit === true && item.kind === 'gear') || (correct && item.kind === 'goods') ? h('select', { dataset: { field: 'slot' } }, [h('option', { value: '' }, item.kind === 'goods' ? 'From its name' : 'None'), ...slotWords.map(s => h('option', { value: s, selected: s === item.slot }, cap(s)))]) : null;
  if (slot) slot.value = item.slot ?? '';
  const weight = rpg && hasWeight(item) ? h('input', { type: 'number', min: '0', max: '99', step: '1', value: String(item.weight) }) : null;
  const soak = rpg && hasSoak(item) ? h('input', { type: 'number', min: '0', max: String(item.soakMax), step: '1', value: String(item.soak ?? 0) }) : null;
  const slotField = slot ? field('Slot', slot) : null;
  const soakField = soak ? field(`Soak (up to ${item.soakMax})`, soak) : null;
  // A change of Kind shows Slot for gear only, and hides Soak once it is goods.
  function matchKind() {
    const equipment = kind ? kind.value === 'equipment' : item.kind === 'gear';
    if (slotField) slotField.hidden = !equipment;
    if (soakField) soakField.hidden = !equipment;
  }
  matchKind();
  const carries = Number.isSafeInteger(item.carry) ? carryField({ value: item.carry, why: item.carryWhy ?? '' }) : null;
  const refusal = h('p', { class: 'fine err', role: 'alert', hidden: true });
  const show = text => {
    refusal.textContent = text;
    if (text) refusal.removeAttribute('hidden');
    else refusal.setAttribute('hidden', '');
  };
  let busy = false;
  const saveBtn = button({ label: 'Save', tone: 'primary', className: 'save', onClick: () => save() });
  const save = async () => {
    if (busy) return;
    const payload = itemPatch(item, {
      name: name.value, qty: qty.value, desc: desc.value, note: note.value, ...(box ? { container: box.value } : {}), ...(kind ? { kind: kind.value } : {}), ...(weight ? { weight: weight.value } : {}), ...(soak ? { soak: soak.value } : {}), ...(rarity ? { rarity: rarity.value } : {}), ...(slot ? { slot: slot.value } : {}),
    }, rpg);
    const carry = carries ? carries.read() : { carry: null };
    if (carry.error) { show(carry.error); return; }
    if (!payload && carry.carry === null) { onCancel?.(); return; }
    show('');
    busy = true;
    saveBtn.disabled = true;
    try {
      const result = await onSave?.(payload, carry.carry);
      if (result && result.ok === false) show(result.message || 'The engine could not do that.');
    } finally {
      busy = false;
      saveBtn.disabled = false;
    }
  };
  return h(
    'form',
    { class: 'iedit', dataset: { form: 'item-edit' }, onSubmit: event => { event.preventDefault?.(); save(); } },
    field('Name', name),
    kind ? field('Kind', kind) : null,
    field('Count', qty),
    field('Description', desc),
    box ? field('Container', box) : null,
    field('Your note', note),
    weight ? field('Weight each', weight) : null,
    soakField,
    rarity ? field('Rarity', rarity) : null,
    slotField,
    carries?.el ?? null,
    correct ? h('p', { class: 'fine', dataset: { why: 'kind' } }, KIND_NOTE[item.kind] ?? '') : null,
    h('p', { class: 'fine' }, 'Changes are kept as written by you. A signature piece keeps its name and count.'),
    refusal,
    h('div', { class: 'brow' }, saveBtn, button({ label: 'Cancel', className: 'cancel', onClick: () => onCancel?.() })),
  );
}
