// A `- item` line for a thing a companion keeps (static rule mark `itemLots`, owner 12 Dec): weapons, armour and gifts of theirs are keepsakes in NPC State, not
// stacks of the Bag, so a loss written as an item line takes the keepsake off their list.

import { labelOf } from '../../scene/domains/common.js';
import { keepsakeNamed, keepsakePeople, personNamed } from '../keepsake-people.js';

function travellers(ctx) {
    let rows = null;
    try { rows = ctx.query('people.travelling', { withAway: true }); } catch { rows = null; }
    return new Set((Array.isArray(rows) ? rows : []).map(row => row?.id).filter(Boolean));
}

/**
 * The result of a `- item X` line whose X is a keepsake: of the person its `from:` names, else (`anyone`: no such thing is in the Bag) of the one person travelling
 * with you who keeps it. null for any other line (a gift, a thing left somewhere, more than one, several keepers, a `from:` that is nobody NPC State holds).
 */
export function loseKeepsake(ctx, line, name, qty, anyone) {
    if (qty !== 1 || labelOf(line, 'to') !== null || labelOf(line, 'left at') !== null) return null;
    const from = labelOf(line, 'from');
    let person = from === null ? null : personNamed(ctx, from);
    if (from === null && anyone) {
        const near = travellers(ctx);
        const keepers = keepsakePeople({ domains: { people: ctx.read('people') } }).filter(each => near.has(each.id) && keepsakeNamed(each, name));
        person = keepers.length === 1 ? personNamed(ctx, keepers[0].id) : null;
    }
    const kept = person ? keepsakeNamed(person, name) : null;
    if (!kept) return null;
    if (person.locked && !anyone) return null;
    if (person.locked) ctx.fail('REFUSED', `${person.name}'s keepsakes are locked by you.`);
    ctx.whileListed?.('people', `/npcs/${person.id}/keepsakes`, kept);
    ctx.call('people.fields', { id: person.id, fields: { keepsake: `- ${kept.name}` } });
    return { summary: `${person.name} no longer has ${kept.name}.`, data: { qty: 1, from: person.name }, narrate: false };
}
