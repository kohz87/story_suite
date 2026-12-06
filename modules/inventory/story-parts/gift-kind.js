// What a gift to a person is (static rule mark `cartLoad`, owner 6 Dec): whether the person travels with you (NPC State's own `people.travelling`, as
// a `who:` line asks it), and whether the thing is a weapon or armour, which a companion keeps as a keepsake in their Equipment, where clothes and
// everything else go in their bag or Inventory.

const HANDS = new Set(['weapon', 'off-hand', 'offhand', 'shield']);
const WORN = new Set(['body', 'head', 'hands', 'accessory']);
const ARMOUR = /\b(?:mail|plate|cuirass|breastplate|chainmail|ringmail|platemail|hauberk|brigandine|gambeson|scale|lamellar|helmet|helm|gauntlet|bracer|greave|pauldron|armou?r|shield|buckler)s?\b/i;

/** Whether the person (`{ id }`) travels with you now. */
export function withYou(ctx, person) {
    let rows = null;
    try { rows = ctx.query('people.travelling', {}); } catch { rows = null; }
    return Array.isArray(rows) && rows.some(row => row?.id === person?.id);
}

/** Whether the def is a weapon or armour: a weapon or off-hand slot, or a body, head, hands (or accessory) piece whose name has an armour noun. Clothes are not. */
export function isGear(def) {
    const slot = String(def?.slot ?? '').toLowerCase();
    return HANDS.has(slot) || (WORN.has(slot) && ARMOUR.test(String(def?.name ?? '')));
}
