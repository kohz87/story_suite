// The one reader of open pack secrets: each met person's first gated secret not yet told, in the pack's own order, and whether its gate is open. Read from the
// given state alone (the stored people, their meters, the scene's list), so the same state gives the same answer; ids and names only, never a text.
import { isTerminalNpcDeath } from '../../core/terminal-lifecycle.js';
import { sceneTargets } from '../../core/core-merge-namesakes.js';
import { ownerTargets } from '../../npc-api/dossier-target.js';
import { namesakes } from '../npc-meters-parts/namesakes.js';
import { normalizeSecrets } from './notes.js';
import { gateOpen } from './revealable.js';

const listOf = value => (Array.isArray(value) ? value : []);

/** The first of `notes` (a person's, in the pack's order) with a gate that is neither told nor closed by hand, or null: `record` is their meters entry. */
export function firstUntold(notes, record, skip = null) {
    const done = new Set([...listOf(record?.unlocked), ...listOf(record?.held), skip]);
    return listOf(notes).find(note => typeof note?.gate === 'string' && !note.when && !done.has(note.id)) ?? null;
}

/** Who the scene has, as a Set of dossier ids: its own list `scene` as NPC State's stamp reads it (calls/hosted-presence.js); with an empty or missing list, the stored flags. */
export function presentIn(npcs, scene) {
    const names = listOf(scene).filter(name => typeof name === 'string' && name.trim());
    if (!names.length) return new Set(npcs.filter(npc => npc.present === true).map(npc => npc.id));
    const named = sceneTargets(npcs, names);
    return new Set([...named.ids, ...named.rest.map(ownerTargets(npcs)).filter(Boolean)].map(String));
}

/**
 * → [{ person, name, note, ready, present, seen }] in the stored order, for each living, not archived person of `slice` (the people domain) with pack
 * secrets. `note`: the first not yet told (null: none left), so a later one whose event came early never goes before it; `ready`: its gate is open (a
 * `quote:` term is not: those words are the story's to say, never to be asked for); `seen`: the replies they were in (the dossier's own count); `name`: as
 * the note shows them. `recordOf(id)`: their meters entry; `byId`: the meters by id; `inputs`: { anchors, place, scene }.
 */
export function openSecrets(slice, { recordOf, byId, inputs = {} }) {
    const npcs = listOf(slice?.order).map(id => slice.npcs?.[id]).filter(npc => npc && typeof npc === 'object' && typeof npc.name === 'string' && npc.name);
    const here = presentIn(npcs, inputs.scene);
    const shared = namesakes(slice);
    const out = [];
    for (const npc of npcs) {
        if (npc.archived === true || isTerminalNpcDeath(npc)) continue;
        const notes = normalizeSecrets(npc.secrets).filter(note => note.gate);
        if (!notes.length) continue;
        const record = recordOf(npc.id) ?? {};
        const first = firstUntold(notes, record);
        const ready = first !== null && gateOpen(first, record, byId, { stages: listOf(npc.castFrom?.stages), anchors: listOf(inputs.anchors), place: inputs.place ?? '', quote: () => false });
        out.push({ person: npc.id, name: shared.shown(npc.id) ?? npc.name, note: first?.id ?? null, ready, present: here.has(npc.id), seen: Number.isSafeInteger(npc.seenCount) && npc.seenCount > 0 ? npc.seenCount : 0 });
    }
    return out;
}
