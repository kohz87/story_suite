// What the notebook reads of the state: the made-up secrets, a person's NPC State entry, and each person's next secret not yet told, of which at most three
// to five are live (the setting `ready.live`, owner 21 Dec; three by default). Pure over the state and the queries it is given: the same state gives the
// same answer. Ids and names here; a text only where a caller asks.

import { isTerminalNpcDeath } from '../../people/core/terminal-lifecycle.js';
import { sceneTargets } from '../../people/core/core-merge-namesakes.js';
import { ownerTargets } from '../../people/npc-api/dossier-target.js';
import { ownersOf } from '../../people/meters/npc-meters-parts/owners.js';
import { readNotebook } from './domain.js';
import { canTalk } from '../can-talk.js';

const LIVE = 3;
// (how many are live: a whole number held to 3..5, else three)
const liveOf = most => (Number.isSafeInteger(most) ? Math.min(5, Math.max(LIVE, most)) : LIVE);
const isInt = value => Number.isSafeInteger(value);
const ask = (query, name, args) => { try { const out = query(name, args); return Array.isArray(out) ? out : []; } catch { return []; } };
const living = npc => Boolean(npc) && npc.archived !== true && !isTerminalNpcDeath(npc);

// Who is here, as npc.secrets.open reads it for a pack secret (open-list.js): the scene's own list, else the stored flags. `people`: the people domain.
function hereOf(people, scene) {
    const npcs = (Array.isArray(people?.order) ? people.order : []).map(id => people.npcs?.[id]).filter(npc => npc && typeof npc.name === 'string' && npc.name);
    const names = (Array.isArray(scene) ? scene : []).filter(name => typeof name === 'string' && name.trim());
    if (!names.length) return new Set(npcs.filter(npc => npc.present === true).map(npc => npc.id));
    const named = sceneTargets(npcs, names);
    return new Set([...named.ids, ...named.rest.map(ownerTargets(npcs)).filter(Boolean)].map(String));
}

/** Whether a secret's id is a made-up one's (`nb_` and eight hex). */
export const isMade = note => typeof note === 'string' && /^nb_[0-9a-f]{8}$/.test(note);

/** `person => entry`: their NPC State entry ({ unlocked, held, … }; {} for none), the owners read once for every person asked. `people`: the people domain. */
export function entriesOf(people) {
    const bonds = people?.bonds?.npcs ?? {};
    let owners = null;
    return person => {
        const dossier = people?.npcs?.[person];
        if (!dossier) return {};
        owners ??= ownersOf(people.npcs);
        const entry = bonds[owners.entryKey(bonds, { ...dossier, id: person })];
        return entry && typeof entry === 'object' ? entry : {};
    };
}

/** The made-up secrets whose person is stored, in the order they were made: [{ key, person, text, clues, turn, mark }] (`mark`: 'told' | 'aside' | null). */
export function madeOf(state) {
    const { made, marks } = readNotebook(state?.domains?.notebook);
    const npcs = state?.domains?.people?.npcs ?? {};
    return Object.entries(made).filter(([, row]) => typeof row?.person === 'string' && npcs[row.person])
        .map(([key, row]) => ({ key, ...row, mark: marks[key]?.s ?? null }))
        .sort((a, b) => a.turn - b.turn || (a.key < b.key ? -1 : 1));
}

/**
 * Each person's next secret not yet told, one a person: their first pack secret (npc.secrets.open of everyone met) or their made-up one (neither told nor
 * set aside, the person living and not archived). → [{ person, name, note, kind: 'pack' | 'made', ready, present, withYou, seen, live }], best first: here,
 * (here) one that could be asked now, travelling with you, the most replies seen, the id. `live`: one of the first `live` (the option: 3 to 5, else three);
 * only a live secret is asked for. `ready`: a pack secret's gate is open;
 * a made-up one has no gate, and waits for its last clue (clue 2, or clue 1 when it kept one) to be shown (clues.js) while it was never asked for and `clues`
 * (the world pulse can tell one; else it waits for none). `present` as
 * npc.secrets.open reads it (the scene's list, else the stored flags); `withYou` and `seen` the dossier's. Someone who cannot talk yet (../can-talk.js: an
 * infant, an animal) is left out, so they hold no live place, until they grow; `everyone`: kept (a clue of a reply written before, clues.js; the
 * narrator's not-yet-told lines, queries.js lines).
 */
export function secretsOf(state, query, { clues = true, everyone = false, live = LIVE } = {}) {
    const npcs = state?.domains?.people?.npcs ?? {};
    const where = (person, present) => ({ present, withYou: npcs[person]?.withYou === true, seen: isInt(npcs[person]?.seenCount) && npcs[person].seenCount > 0 ? npcs[person].seenCount : 0 });
    const talks = person => everyone || canTalk(npcs[person]);
    const pack = ask(query, 'npc.secrets.open', { met: true }).filter(row => typeof row?.note === 'string' && row.note && talks(row.person))
        .map(row => ({ person: row.person, name: row.name, note: row.note, kind: 'pack', ready: row.ready === true, ...where(row.person, row.present === true) }));
    const untold = madeOf(state).filter(row => row.mark === null && living(npcs[row.person]) && talks(row.person) && !pack.some(other => other.person === row.person));
    // (who is here, for a made-up secret's person: asked only when there is one)
    const here = untold.length ? hereOf(state?.domains?.people, (() => { try { return query('scene.present', {}); } catch { return null; } })()) : new Set();
    const made = untold.map(row => ({ person: row.person, name: String(npcs[row.person].name ?? ''), note: row.key, kind: 'made', ready: true, ...where(row.person, here.has(row.person)) }));
    // (one who could be asked now goes before a gate still shut, so a shut gate never holds a place while someone here could tell)
    const rows = [...pack, ...made].sort((a, b) => Number(b.present) - Number(a.present) || Number(b.present && b.ready) - Number(a.present && a.ready) || Number(b.withYou) - Number(a.withYou)
        || b.seen - a.seen || (a.person < b.person ? -1 : a.person > b.person ? 1 : 0));
    // (a made-up secret's wait for its clues changes nothing of the order, so it is live, and clued, as before; it is ready once its last clue was shown, or
    // once it was asked for: a hold or a deleted clue never leaves it waiting for good)
    const shown = readNotebook(state?.domains?.notebook).clues;
    const asked = untold.length && clues ? new Set(Object.values(state?.domains?.ready?.rows ?? {}).map(row => row?.note)) : new Set();
    const last = row => untold.find(item => item.key === row.note).clues.length;
    const waits = row => clues && row.kind === 'made' && last(row) > 0 && !Object.hasOwn(shown, `${row.note}#${last(row)}`) && !asked.has(row.note);
    const most = liveOf(live);
    return rows.map((row, i) => ({ ...row, live: i < most, ...(waits(row) ? { ready: false } : {}) }));
}
