// The Bag v4 answers (H22): `inventory.bagEdit`, the Bag Edit window's model with the limits the chat holds, and `inventory.loads`, each
// person's load against their limit (the reader, then everyone travelling with you). Read only.

import { isPlainObject } from '../scene/domains/common.js';
import { bagTableModel } from './bag-table-model.js';
import { keepsakePeople } from './keepsake-people.js';
import { membersOf } from './validate-parts/party.js';
import { personLoad } from './load-people.js';
import { loadLimitOf } from './load-limit.js';
import { limitLevel } from './bag-tree-loads.js';
import { atLimit } from './gear/carry-parts/load.js';
import { readerLoad } from './queries-parts/own-load.js';
import { storyMountsOf } from './story-mounts.js';
import { WALLET_KEY, resolveCurrency } from './money.js';
import { kitOpen } from './edit-parts/kit.js';
import { listItems } from './queries-parts/list.js';
import { pileKey } from './pile-key.js';
import { skillRooms, skillRows } from './skill-room.js';
import { isPiece } from './bag-table-pieces.js';

const settingsOf = env => { try { return env?.settings?.() ?? {}; } catch { return {}; } };
const keepsakesOf = (state, id) => keepsakePeople(state).find(person => person.id === id)?.keepsakes ?? [];
// The definitions nothing is of any more, and their names (`{ defs, aliases }`, as resolveDef reads them): a name written again is that item again (bag-again.js), so the preview weighs it so.
function goneDefs(inv) {
    const used = new Set(Object.values(inv?.stacks ?? {}).map(stack => stack.def));
    const defs = Object.fromEntries(Object.entries(inv?.defs ?? {}).filter(([id]) => !used.has(id)).map(([id, { name, kind, slot, weight }]) => [id, { name, kind, slot, weight }]));
    return { defs, aliases: Object.fromEntries(Object.entries(inv?.aliases ?? {}).filter(([, id]) => Object.hasOwn(defs, id))) };
}
const copy = value => (isPlainObject(value) ? { ...value } : {});
// The scene's mounts and carts with the party that are `owner`'s (load-animals.js; own-load.js: a companion's when its `where` names them as rider or leader), as their carriers: `{ stack: null, name, kind: 'mount', carry, scene: true }`.
const sceneMounts = (picture, owner = 'party') => picture.animals.filter(row => row.withParty && (row.owner ?? 'party') === owner).map(row => ({ stack: null, name: row.name, kind: 'mount', carry: row.carry, scene: true }));

/**
 * `inventory.bagEdit { people }` (`people`: who travels with you, `[{ id, name }]`): the Bag Edit model (bag-table-model.js), each person with
 * the keepsakes NPC State holds for them (H20), and (H22) `limits` and `caps` as the chat holds them, `here` (the scene's place) and
 * `loadLimit` (the load setting: your base when the chat has none of its own) and `mounts` (the scene's mounts and carts with you, `[{ name,
 * carry }]`: they add to your limit); (H25) `purse` (your wallet in the smallest unit), `currency` (inventory.currency's) and `starting` (true
 * while the story has not begun: a purse set then is the starting purse). `storyMounts` (story-mounts.js; left out when there is none):
 * every mount and cart of the story, as the Bag shows it. An item not worn has its `pile` (pile-key.js): the Bag tab shows those alike as one row. Gear whose every piece is a stack
 * of its own has `piece: true`: the Edit shows those alike as one line. `skillRooms` (left out when there is none): the rooms the reader's skills give
 * containers of their names, and then `madeMount: true` on what was made a mount: a new name makes it no bag (bag-text-room.js). `gone` (left out when there is none): goneDefs' answer.
 */
export function bagEditAnswer(state, args, env, tools = null) {
    const inv = state?.domains?.inventory;
    const rooms = skillRows((name, asked) => tools?.query?.(name, asked));
    const model = bagTableModel(inv, { people: Array.isArray(args?.people) ? args.people : [], roomFor: skillRooms(null, rooms) });
    const mounts = storyMountsOf(state, tools, env, { people: model.people, known: [...new Set([...model.items.map(item => item.place).filter(Boolean), ...Object.keys(inv?.caps ?? {})])] });
    // (a stack on a story mount carries that mount's key, `mount`: the Bag text writes it under the mount's header, mount-load.js)
    const keys = new Set(mounts.map(mount => mount.key));
    const piles = new Map(listItems(inv, null, null, true).filter(row => row.equipped === null).map(row => [row.stack, pileKey(row)]));
    const items = model.items.map(item => ({
        ...item,
        ...(keys.has(inv?.stacks?.[item.stack]?.on) ? { mount: inv.stacks[item.stack].on } : {}),
        ...(piles.has(item.stack) ? { pile: piles.get(item.stack) } : {}),
        ...(isPiece(inv, inv?.stacks?.[item.stack]) ? { piece: true } : {}),
        ...(rooms.length && (inv?.stacks?.[item.stack]?.mount === true || inv?.defs?.[item.def]?.mount === true) ? { madeMount: true } : {}),
    }));
    const gone = goneDefs(inv);
    return {
        ...model,
        items,
        ...(Object.keys(gone.defs).length ? { gone } : {}),
        ...(rooms.length ? { skillRooms: rooms } : {}),
        ...(mounts.length ? { storyMounts: mounts } : {}),
        people: model.people.map(person => ({ ...person, keepsakes: keepsakesOf(state, person.id), purse: inv?.wallets?.[person.id]?.[WALLET_KEY] ?? 0 })),
        limits: copy(inv?.limits), caps: copy(inv?.caps), ...(Array.isArray(inv?.bases) ? { bases: [...inv.bases] } : {}), here: String(state?.domains?.scene?.place?.name ?? ''),
        loadLimit: loadLimitOf(settingsOf(env).loadLimit),
        mounts: sceneMounts(readerLoad(state, tools, env)).map(({ name, carry }) => ({ name, carry })),
        purse: Number.isSafeInteger(inv?.wallets?.party?.[WALLET_KEY]) ? inv.wallets.party[WALLET_KEY] : 0,
        currency: resolveCurrency(settingsOf(env)), starting: kitOpen(env),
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
    // (yours as items.carry has it: your carriers and the scene's mounts and carts with you)
    const own = readerLoad(state, tools, env);
    const reader = {
        owner: 'party', base: own.base, carriers: [...own.carriers, ...sceneMounts(own)], limit: own.capacity, load: own.load, encumbered: own.encumbered,
        name: typeof persona === 'string' && persona.trim() ? persona.trim() : 'You', gender: '',
    };
    const npcs = state?.domains?.people?.npcs ?? {};
    // (a companion's own mounts add to their limit, and what is loaded on them is their load)
    const roomFor = skillRooms(query);
    const others = membersOf(query, { withAway: true }).map(member => {
        const own2 = personLoad(inv, member.id, { fixed, keepsakes: keepsakesOf(state, member.id).length, roomFor, also: stack => own.heldBy?.[stack.id] === member.id });
        const mounts = sceneMounts(own, member.id);
        const limit = own2.limit + mounts.reduce((sum, row) => sum + row.carry, 0);
        return { ...own2, carriers: [...own2.carriers, ...mounts], limit, encumbered: atLimit(own2.load, limit), name: member.name, gender: String(npcs[member.id]?.gender ?? '') };
    });
    return [reader, ...others].map(row => ({ ...row, level: limitLevel(row.load, row.limit) }));
}
