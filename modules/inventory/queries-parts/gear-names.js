// Who wears what on the gear screens and how a bound piece names its member.

import { membersOf } from '../validate.js';
import { asker } from './shared-ask.js';

// Who wears what on the gear screens: the party's bag is the reader's (their persona), the others are the people travelling with them.
// → { names: Map(owner → name), owners: [{ value, label }] } (the reader first, as owner `party`).
export function gearWearers(state, tools, env) {
    const query = asker(tools);
    const members = membersOf(query);
    let persona = '';
    try { persona = String(env.persona?.() ?? '').trim(); } catch { persona = ''; }
    const own = persona || 'The party';
    const names = new Map([['party', own], ...members.map(member => [member.id, member.name])]);
    return { names, owners: [{ value: 'party', label: own }, ...members.map(member => ({ value: member.id, label: member.name }))] };
}

// (how a bound piece names its member: the party's roster, else the ID)
export function boundNames(state, tools, env) {
    let names = null;
    return id => {
        if (!names) { try { names = gearWearers(state, tools, env).names; } catch { names = new Map(); } }
        return names.get(id);
    };
}
