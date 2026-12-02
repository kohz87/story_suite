// Reads who is travelling with the reader for the wear rules and the load, and names an owner, someone who left too.

import { OWNER_RE } from '../../scene/domains/common.js';
import { trimText } from '../../scene/names.js';
import { asking } from './shared-asking.js';
import { STRINGS } from '../../../core/strings.js';

const told = name => (typeof name === 'string' && name.trim() ? trimText(name, 60) : null);

// The people travelling with the reader, in NPC State's order: `people.travelling` (null when no people slice answers). → [{ id, name }]
// `withAway`: those away too (still with the reader, so not "left").
export function membersOf(query, { withAway = false } = {}) {
    const listed = asking(query, 'people.travelling', withAway ? { withAway: true } : {});
    const seen = new Set();
    return (Array.isArray(listed) ? listed : [])
        .filter(person => typeof person?.id === 'string' && OWNER_RE.test(person.id) && person.id !== 'party' && !seen.has(person.id) && seen.add(person.id))
        .map(person => ({ id: person.id, name: told(person.name) ?? person.id }));
}

// What an owner is called, someone who left too: a travelling person's name, else NPC State's list (`people.list`, which also holds those who left), else
// "Someone who left": never the ID of someone who left. With no people slice answering there is no one to have left: "A party member", still never the ID.
export function holderName(query, id) {
    if (id === 'party') return 'the party';
    for (const list of ['people.travelling', 'people.list']) {
        const rows = asking(query, list, {});
        const found = told(Array.isArray(rows) ? rows.find(row => row?.id === id)?.name : null);
        if (found) return found;
    }
    return Array.isArray(asking(query, 'people.list', {})) ? STRINGS.inventory.gear.someoneLeft : STRINGS.inventory.gear.someoneHolding;
}

// The same, for a command's summary.
export function ownerSaid(ctx, id) {
    return holderName((name, args) => ctx.query(name, args), id);
}
