// After a rename (./rename.js), the meter side follows in the same step: the person's entry takes the new name, and the ties other entries keep under the old
// name's key move to the new one, so a later `~ tie … with: <new name>` adds to and takes from the same tie. Where a namesake still has the old name, ties stay.
import { NPC_DOMAIN, isObject, npcKey } from '../npc-meters-config.js';
import { readTies, tiesText } from '../../notes/npc-notes-ties.js';

/** `key`: the renamed person's id; `old`, `name`: what they were and are called. Writes the transaction's meter draft. */
export function renameRecords(ctx, { key, name, old }) {
    const bonds = ctx.draft(NPC_DOMAIN).npcs;
    if (isObject(bonds?.[key])) bonds[key].name = name;
    const from = npcKey(old);
    const to = npcKey(name);
    const kept = ctx.read('people')?.npcs?.[key]?.aliases;
    if (!from || !to || from === to || !(Array.isArray(kept) ? kept : []).some(alias => npcKey(alias) === from)) return;
    for (const [id, record] of Object.entries(isObject(bonds) ? bonds : {})) {
        const ties = id === key ? null : readTies(record?.ties);
        if (!ties?.[from]) continue;
        const tags = [...new Set([...(ties[to] ?? []), ...ties[from]])];
        const { [from]: _moved, [to]: _had, ...rest } = ties;
        record.ties = tiesText({ ...rest, [to]: tags });
    }
}
