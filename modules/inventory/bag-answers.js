// The Bag v4 answers (H22): `inventory.bagEdit`, the Bag Edit window's model with the limits the chat holds, and `inventory.loads`, each
// person's load against their limit (the reader, then everyone travelling with you). Read only.

import { isPlainObject } from '../scene/domains/common.js';
import { bagTableModel } from './bag-table-model.js';
import { keepsakePeople } from './keepsake-people.js';
import { membersOf } from './validate-parts/party.js';
import { personLoad } from './load-people.js';
import { loadLimitOf } from './load-limit.js';
import { limitLevel } from './bag-tree-loads.js';

const settingsOf = env => { try { return env?.settings?.() ?? {}; } catch { return {}; } };
const keepsakesOf = (state, id) => keepsakePeople(state).find(person => person.id === id)?.keepsakes ?? [];
const copy = value => (isPlainObject(value) ? { ...value } : {});

/**
 * `inventory.bagEdit { people }` (`people`: who travels with you, `[{ id, name }]`): the Bag Edit model (bag-table-model.js), each person with
 * the keepsakes NPC State holds for them (H20), and (H22) `limits` and `caps` as the chat holds them, `here` (the scene's place) and
 * `loadLimit` (the load setting: your base when the chat has none of its own).
 */
export function bagEditAnswer(state, args, env) {
    const inv = state?.domains?.inventory;
    const model = bagTableModel(inv, { people: Array.isArray(args?.people) ? args.people : [] });
    return {
        ...model,
        people: model.people.map(person => ({ ...person, keepsakes: keepsakesOf(state, person.id) })),
        limits: copy(inv?.limits), caps: copy(inv?.caps), here: String(state?.domains?.scene?.place?.name ?? ''),
        loadLimit: loadLimitOf(settingsOf(env).loadLimit),
    };
}

/**
 * `inventory.loads`: `[{ owner, name, gender, load, limit, base, carriers, encumbered, level }]` (`level`: 'over' past the limit, 'at' right at it, else 'normal'), the reader first ('party', named by the persona,
 * else 'You'), then each person travelling with you (away ones too) with the keepsakes they keep counted (load-people.js).
 */
export function loadsAnswer(state, tools, env) {
    const inv = state?.domains?.inventory;
    const query = (name, args) => tools?.query?.(name, args);
    let persona = null;
    try { persona = query('persona.name'); } catch { persona = null; }
    const fixed = settingsOf(env).loadLimit;
    const reader = { ...personLoad(inv, 'party', { fixed }), name: typeof persona === 'string' && persona.trim() ? persona.trim() : 'You', gender: '' };
    const npcs = state?.domains?.people?.npcs ?? {};
    const others = membersOf(query, { withAway: true }).map(member => ({
        ...personLoad(inv, member.id, { fixed, keepsakes: keepsakesOf(state, member.id).length }),
        name: member.name, gender: String(npcs[member.id]?.gender ?? ''),
    }));
    return [reader, ...others].map(row => ({ ...row, level: limitLevel(row.load, row.limit) }));
}
