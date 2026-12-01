// The Bag's answer as inventory.bagGroups gives it (the mock's sample: a pack with a food sack inside, loose supplies, the reader's worn gear, Sai's
// keepsake and a blanket left at the Stray Oar). `bagGroupsAnswer()` → { carried, equipment, left }: feed bagView(bagGroupsAnswer()).
const row = (stack, name, qty, desc = '') => ({ stack, name, qty, desc });

/** A fresh inventory.bagGroups answer. */
export function bagGroupsAnswer() {
  return {
    carried: [
      { type: 'container', row: row('pack', 'Pack', 1, 'trapper pack'), groups: [
        { type: 'container', row: row('food', 'Food sack', 1, '¾ full'), groups: [{ type: 'kind', kind: 'consumable', rows: [row('oat', 'Oatcake rations', 4, 'days')] }] },
        { type: 'kind', kind: 'equipment', rows: [row('knife', 'Trapper’s skinning knife', 1, 'new')] },
        { type: 'kind', kind: 'material', rows: [row('wire', 'Brass snare wire', 3, 'trapper’s kit · new')] },
      ] },
      { type: 'kind', kind: 'supply', rows: [row('arrows', 'Field arrows', 32, 'quiver')] },
    ],
    equipment: [
      { id: 'you', name: 'You', items: [row('bow', 'War-weight yew bow', 1, 'fine +1 · hands'), row('cloak', 'Wool cloak', 1, 'body')] },
      { id: 'npc_sai', name: 'Sai', keepsakes: [{ name: 'Bronze-studded bracer', description: 'left arm' }] },
    ],
    left: [{ place: 'Stray Oar', items: [row('blanket', 'Wool blanket', 2, 'rented room')] }],
  };
}
